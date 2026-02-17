
import re
import csv
import io
import asyncio
from typing import List, Dict, Any, Optional
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app import models
from .base import BaseParser

CHECKPOINT_IMPLIED_SERVICES = {
    'domain-udp': ('udp', '53'),
    'domain-tcp': ('tcp', '53'),
    'https': ('tcp', '443'),
    'http': ('tcp', '80'),
    'ldap': ('tcp', '389'),
    'ldap_udp': ('udp', '389'),
    'microsoft-ds': ('tcp', '445'),
    'microsoft-ds-udp': ('udp', '445'),
    'icmp-proto': ('icmp', 'any'),
    'snmp': ('udp', '161'),
    'ntp': ('udp', '123'),
    'bootp': ('udp', '67'),
    'bootpc': ('udp', '68'),
    'ospf': ('ip', '89'),
    'tacacs': ('tcp', '49'),
    'tacacsplus': ('tcp', '49'),
    'radius': ('udp', '1812-1813'),
    'new-radius': ('udp', '1812'),
    'new-radius-accounting': ('udp', '1813'),
    'radius-accounting': ('udp', '1813'),
    'ssh_version_2': ('tcp', '22'),
    'ssh': ('tcp', '22'),
    'ftp': ('tcp', '21'),
    'telnet': ('tcp', '23'),
    'smtp': ('tcp', '25'),
    'pop3': ('tcp', '110'),
    'pop3s': ('tcp', '995'),
    'imap': ('tcp', '143'),
    'imaps': ('tcp', '993'),
    'imap-ssl': ('tcp', '993'),
    'https_proxy': ('tcp', '8080'), # Common guess
    'http_proxy': ('tcp', '8080'),
    'http_and_https_proxy': ('tcp', '8080'),
    'cifs': ('tcp', '445'),
    'cifs_': ('tcp', '445'),
    'smb': ('tcp', '445'),
    'nbsession': ('tcp', '139'),
    'netbios-session': ('tcp', '139'),
    'nbname': ('udp', '137'),
    'nbdatagram': ('udp', '138'),
    'snmp-read': ('udp', '161'),
    'snmp-trap': ('udp', '162'),
    'syslog': ('udp', '514'),
    'ntp-udp': ('udp', '123'),
    'ntp-tcp': ('tcp', '123'),
    'ms-sql-server': ('tcp', '1433'),
    'ms-sql': ('tcp', '1433'),
    'mysql': ('tcp', '3306'),
    'postgresql': ('tcp', '5432'),
    'oracle': ('tcp', '1521'),
    'sqlnet2-1521': ('tcp', '1521'),
    'lotus': ('tcp', '1352'),
    'ldap-ssl': ('tcp', '636'),
    'vnc': ('tcp', '5900'),
    'rdp': ('tcp', '3389'),
    'remote_desktop_protocol': ('tcp', '3389'),
    'cpmi': ('tcp', '18190'), # Check Point Management
    'fw1_ica_services': ('tcp', '18264'),
    'kerberos_v5_tcp': ('tcp', '88'),
    'kerberos_v5_udp': ('udp', '88'),
}

class CheckPointParser(BaseParser):
    """
    Parses Check Point configuration.
    Supports:
    - objects_5_0.C (Objects/Groups) - Recursive syntax
    - policy.csv (Security Policies)
    - nat.csv (NAT Rules)
    """
    def __init__(self, session_id: str, db: AsyncSession):
        super().__init__(session_id, db)
        self.network_group_mapping = [] # List of (group_name, member_name)
        self.service_group_mapping = [] # List of (group_name, member_name)

    async def parse(self, config_data: Any):
        # config_data can be a dict (from ZIP) or string (from single file)
        
        objects_content = ""
        policy_content = ""
        nat_content = ""
        interfaces_content = ""

        if isinstance(config_data, dict):
            # ZIP upload: Extract specific files (objects_5_0.c, policy.csv, nat.csv)
            objects_content = config_data.get('objects_5_0.c', "") or config_data.get('objects', "")
            policy_content = config_data.get('policy.csv', "") or config_data.get('policy', "")
            nat_content = config_data.get('nat.csv', "") or config_data.get('nat', "")
            interfaces_content = config_data.get('show_configuration.txt', "") or config_data.get('interfaces', "")
        else:
            # Single file fallback
            if config_data.strip().startswith("(") and "rules" not in config_data[:100]:
                 objects_content = config_data
            elif "interface" in config_data[:100] and "set" in config_data[:100]:
                 interfaces_content = config_data
            else:
                 policy_content = config_data

        # 1. Parse Interfaces (to execute interface-based logic later if needed)
        if interfaces_content:
            await self.parse_interfaces(interfaces_content)

        # 2. Parse Objects (Base definitions from objects_5_0.c)
        if objects_content:
            await self.parse_objects(objects_content)

        # 4. Parse NAT (Update objects with NAT IPs)
        if nat_content:
            await self.parse_nat(nat_content)

        # 5. Parse Policies
        if policy_content:
            await self.parse_policies(policy_content)


        # 6. Resolve Deferred Group Memberships
        if self.network_group_mapping:
            await self._resolve_network_group_members()
            
        if self.service_group_mapping:
            await self._resolve_service_group_members()

    async def parse_interfaces(self, content: str):
        """
        Parses Gaia 'show configuration' output for interfaces and routes.
        """
        # Regex for capturing interface IP and mask
        # set interface eth0 ipv4-address 10.1.1.1 mask-length 24
        # set interface eth0 ipv4-address 10.1.1.1 subnet-mask 255.255.255.0
        
        # We might want to store these as 'Interface' objects or just use for Zone inference
        # For now, let's just create them as NetworkObjects of type 'interface' so they are visible
        
        # Variable whitespace handling
        # standard: set interface <name> ...
        
        lines = content.split('\n')
        for line in lines:
            line = line.strip()
            if not line.startswith('set interface'):
                continue
                
            # Extract interface name
            # match: set interface eth0 ...
            match_name = re.search(r'set interface (\S+)', line)
            if not match_name:
                continue
            
            if_name = match_name.group(1)
            
            # Extract IPv4
            ip = None
            mask = None
            
            # Try mask-length
            match_ip_len = re.search(r'ipv4-address\s+([\d\.]+)\s+mask-length\s+(\d+)', line)
            if match_ip_len:
                ip = match_ip_len.group(1)
                mask = match_ip_len.group(2) # length
            else:
                # Try subnet-mask
                match_ip_mask = re.search(r'ipv4-address\s+([\d\.]+)\s+subnet-mask\s+([\d\.]+)', line)
                if match_ip_mask:
                     ip = match_ip_mask.group(1)
                     mask = match_ip_mask.group(2) # x.x.x.x
            
            if ip and mask:
                # Create object
                obj_name = f"failed-interface-{if_name}" # Use distinct name? Or just if_name?
                # Checkpoint interfaces are often used in spoofing checks, but in policy usually 'eth0' is not used directly as source/dst
                # But creating it helps visualization
                value = f"{ip}/{mask}"
                await self._create_network_object(f"{if_name}", "interface", value)

        # OSPF Areas
        # set ospf area backbone on
        # set ospf area 0.0.0.0 on
        
        for line in lines:
            if 'set ospf area' in line:
                # set ospf area <area> on/off ...
                match_ospf = re.search(r'set ospf area (\S+)', line)
                if match_ospf:
                    area = match_ospf.group(1)
                    
                    # Normalize:
                    # backbone -> 0.0.0.0
                    if area.lower() == 'backbone':
                        normalized_area = '0.0.0.0'
                    else:
                        normalized_area = area
                    
                    # Store as a dummy object for now so it's visible?
                    # Or maybe add to a specific structure if models supported it.
                    # For now: NetworkObject with type 'ospf_area'
                    
                    # Deduplicate name
                    obj_name = f"OSPF_Area_{normalized_area}"
                    await self._create_network_object(obj_name, "ospf_area", normalized_area)
    
    async def parse_objects(self, content: str):
        """
        Parses objects_5_0.C using recursive parenthesis logic.
        Handles two Check Point patterns:
          1. Container blocks:  :services ( ... )  :network_objects ( ... )
          2. Object entries:    : (ObjectName :type (tcp) :port (80))
        """
        
        if not content:
            print("[WARN] parse_objects called with empty content!")
            return

        print(f"[INFO] Starting parse_objects with content length: {len(content)}")
        # print(f"[DEBUG] Content start: {content[:100]}...")

        # Step 1: Find and recurse into container blocks like :services (...), :network_objects (...)
        # These have a key name between ':' and '(' — e.g. :services (...)
        # The _object_iterator only matches `: (Name ...)` pattern, NOT `:key (...)` containers
        CONTAINERS = ['network_objects', 'users', 'services', 'globals', 'props']
        
        for container_name in CONTAINERS:
            # Search for :container_name followed by whitespace then (
            pattern = re.compile(r':' + re.escape(container_name) + r'\s*\(', re.IGNORECASE)
            for m in pattern.finditer(content):
                paren_start = m.end() - 1  # Position of the opening (
                paren_end = self._find_closing_paren(content, paren_start)
                if paren_end != -1:
                    inner = content[paren_start + 1:paren_end]
                    print(f"[INFO] Parser found container :{container_name} ({len(inner)} chars)")
                    await self.parse_objects(inner)
                else:
                    print(f"[WARN] Could not find closing paren for container :{container_name}")
        
        # Step 2: Iterate over direct object entries: : (Name ...)
        iterator = self._object_iterator(content)
        
        # Implied/built-in services that should be skipped during conversion
        # These are Checkpoint-specific DCE-RPC, RPC, and DCOM services with no FortiGate equivalent
        IMPLIED_SERVICES = {
            # MS Exchange DCE-RPC services
            'MSExchangeDSNSPI', 'MSExchangeIS', 'MSExchangeDirRef', 'MSExchangeDSRep',
            'MSExchangeMTA', 'MSExchangeDSXDS', 'MSExchangeSysAtt', 'MSExchangeSysAttPriv',
            'MSExchangeStoreAdm', 'MSExchangeADL', 'MSExchangeDirRep', 'MSExchangeIS_Async',
            # NIS/YP RPC services
            'ypbind', 'yppasswd', 'ypserv', 'ypupdated', 'ypxfrd',
            # NFS RPC services
            'mountd', 'nfsprog', 'nlockmgr', 'pcnfsd',
            # DCOM / WMI DCE-RPC services
            'DCOM-IWbemLevel1Login', 'DCOM-IRemUnknown',
            'IWbemServices', 'IWbemFetchSmartEnum', 'IWbemWCOSmartEnum', 'IenumWbemClassObject',
        }

        svc_count = 0  # DEBUG counter
        for obj_name, obj_data, obj_raw_content in iterator:
             # Context7 Best Practice: Yield control to event loop during heavy parsing
             await asyncio.sleep(0)
             
             # Skip known container names if the iterator picks them up too
             if obj_name in CONTAINERS:
                 continue

             # Skip implied/built-in services (no FortiGate equivalent)
             if obj_name in IMPLIED_SERVICES:
                 continue

             obj_type = obj_data.get('type') or obj_data.get(':type')
             class_name = obj_data.get('ClassName') or obj_data.get(':ClassName')
             
             # Explicitly check for :AdminInfo to get nested ClassName if missing or generic
             match_admin = re.search(r':AdminInfo\s*\(', obj_raw_content)
             if match_admin:
                 admin_start = match_admin.end() - 1
                 admin_end = self._find_closing_paren(obj_raw_content, admin_start)
                 if admin_end != -1:
                     admin_content = obj_raw_content[admin_start+1:admin_end]
                     admin_attrs = self._extract_attributes_flat(admin_content)
                     
                     if 'ClassName' in admin_attrs:
                         class_name = admin_attrs['ClassName']

             # If ClassName is missing in flat attributes, try looking in raw content via Regex
             # This helps if AdminInfo parsing failed or ClassName is elsewhere
             if not class_name:
                 match_class = re.search(r':ClassName\s*\(([^()]+)\)', obj_raw_content)
                 if match_class:
                     class_name = match_class.group(1).strip()
             
             # Fallback: check for member_class in obj_data
             member_class = obj_data.get('member_class') or obj_data.get(':member_class')
             if not class_name and member_class == 'service':
                 class_name = 'service_group'

             # Map ClassName to type (prioritize ClassName if available as it is more specific)
             if class_name:
                 if class_name == 'host_plain': obj_type = 'host'
                 elif class_name == 'gateway_plain': obj_type = 'host' 
                 elif class_name == 'network': obj_type = 'network'
                 elif class_name == 'address_range': obj_type = 'address_range'
                 elif class_name == 'group': obj_type = 'group'
                 elif class_name == 'network_object_group': obj_type = 'group'
                 elif class_name == 'service_tcp': obj_type = 'tcp-service' # Explicit checks
                 elif class_name == 'service_udp': obj_type = 'udp-service'
                 elif class_name == 'udp_service': obj_type = 'udp-service' # Handle both variations if needed
                 elif class_name == 'tcp_service': obj_type = 'tcp-service'
                 elif class_name == 'service_group': obj_type = 'service_group'
                 elif class_name == 'other_service': obj_type = 'other-service'
                 elif class_name == 'icmpv6_service': obj_type = 'icmpv6-service'
                 elif class_name == 'icmp_service': obj_type = 'icmp-service' # Explicit check
                 elif class_name == 'rpc_service': obj_type = 'rpc-service'
                 elif class_name == 'dce_rpc_service': obj_type = 'dce-rpc-service'
                 elif class_name == 'dcerpc_service': obj_type = 'dce-rpc-service'
              
             if not obj_type:
                 # sometimes it's inside a 'type' key
                 # print(f"[DEBUG-PARSE] SKIPPED (no type): name={obj_name} data_keys={list(obj_data.keys())} raw_preview={obj_raw_content[:200]}")
                 continue
                 
             # Normalize parsing based on type
             obj_type_lower = obj_type.lower()

             # Skip DCE-RPC and RPC service types entirely (implied Checkpoint services)
             if obj_type_lower in ['dce-rpc-service', 'rpc-service']:
                 continue
             
             if obj_type == 'host':
                 ip = obj_data.get('ipaddr')
                 if ip:
                     await self._create_network_object(obj_name, 'host', ip)
             
             elif obj_type == 'network':
                 ip = obj_data.get('ipaddr') or obj_data.get('ip-address')
                 mask = obj_data.get('netmask') or obj_data.get('subnet-mask')
                 if ip and mask:
                     await self._create_network_object(obj_name, 'network', f"{ip}/{mask}")

             elif obj_type == 'address_range' or obj_type == 'range':
                 first = obj_data.get('ipaddr_first')
                 last = obj_data.get('ipaddr_last')
                 if first and last:
                     await self._create_network_object(obj_name, 'range', f"{first}-{last}")

             elif obj_type_lower in ['group', 'service_group', 'network_object_group']:
                 # Handle Groups
                 members = []
                 # Extract members (ReferenceObject blocks)
                 # : (ReferenceObject ... :Name (MEMBER) ... )
                 
                 # We iterate over children of this block using a fresh iterator on inner content
                 start_paren = obj_raw_content.find('(')
                 if start_paren != -1:
                     # Find matching closing paren for the *whole object*
                     # But obj_raw_content is likely just the block from : to end
                     end_paren = self._find_closing_paren(obj_raw_content, start_paren)
                     if end_paren != -1:
                         inner = obj_raw_content[start_paren+1:end_paren]
                         
                         sub_iter = self._object_iterator(inner)
                         for sub_name, sub_data, sub_raw in sub_iter:
                             if sub_name == 'ReferenceObject':
                                 member_name = sub_data.get('Name')
                                 if member_name:
                                     members.append(member_name)

                 if members:
                     print(f"[INFO] Found Group {obj_name} with {len(members)} members")

                     if obj_type_lower == 'service_group':
                         await self._ensure_service_group(obj_name)
                         for m in members:
                             self.service_group_mapping.append((obj_name, m))
                     else:
                         await self._ensure_network_group(obj_name)
                         for m in members:
                             self.network_group_mapping.append((obj_name, m))


             # Service Handling - Normalized
             # Check for standard types or generic 'udp'/'tcp'
             
             # Check for generic IP protocol (other_service with numeric protocol)
             # Should be prioritized if it has a specific protocol number
             proto_num = obj_data.get('protocol')
             
             # If it's other_service or generic service and has a protocol number that isn't standard TCP/UDP/ICMP
             if obj_type_lower in ['other-service', 'other', 'service'] and proto_num and proto_num.isdigit():
                 p_num = int(proto_num)
                 if p_num not in [1, 6, 17, 58]: # Not ICMP, TCP, UDP, ICMPv6
                     # Treat as generic IP protocol
                     await self._create_service_object(obj_name, 'ip', str(p_num))
                     continue # Skip standard processing for this object, continue to next
             
             if obj_type_lower in ['service', 'udp-service', 'tcp-service', 'icmp-service', 'udp', 'tcp', 'icmp', 'other', 'other-service', 'icmpv6-service', 'icmpv6']:
                 
                 port = obj_data.get('port')
                 svc_count += 1
                 print(f"[DEBUG-SVC] #{svc_count} name={obj_name} type={obj_type_lower} port_raw={repr(port)} keys={list(obj_data.keys())}")
                 protocol = 'tcp' # default
                 
                 if 'udp' in obj_type_lower: protocol = 'udp'
                 elif 'icmpv6' in obj_type_lower: protocol = 'icmp6'
                 elif 'icmp' in obj_type_lower: protocol = 'icmp'
                 
                 # Resolve protocol number if needed (6=tcp, 17=udp)
                 proto_num = obj_data.get('protocol')
                 if proto_num == '6': protocol = 'tcp'
                 elif proto_num == '17': protocol = 'udp'
                 elif proto_num == '1': protocol = 'icmp'
                 elif proto_num == '58': protocol = 'icmp6'

                 # Special handling for ICMP/ICMPv6 type and code
                 if protocol in ['icmp', 'icmp6']:
                     icmp_type = obj_data.get('icmp_type') or obj_data.get('type')
                     icmp_code = obj_data.get('icmp_code') or obj_data.get('code')
                     
                     # Check Point stores 'type' field inside object sometimes, which conflicts with object type
                     # But for icmp objects, usually key is icmp-type or similar.
                     # In the example: :icmp_type (128) :icmp_code ()
                     
                     if not icmp_type and protocol == 'icmp':
                         # Try 'type' if available and looks like integer
                         val = obj_data.get('type')
                         if val and val.isdigit(): icmp_type = val

                     if icmp_type:
                         if icmp_code and icmp_code.strip():
                             port = f"{icmp_type}/{icmp_code}"
                         else:
                             port = f"{icmp_type}/any"
                     else:
                         port = "any" # All ICMP if no type specified

                 # Normalize Check Point port expressions (e.g. ">0", ">1023", empty)
                 # to FortiGate-compatible ranges for TCP/UDP/SCTP
                 if protocol in ['tcp', 'udp', 'sctp']:
                     port = self._normalize_cp_port(port)

                 if port:
                     await self._create_service_object(obj_name, protocol, port)

    def _object_iterator(self, content: str):
        """
        Yields (name, attributes_dict, raw_content).
        Implements a recursive descent parser to handle nested parens.
        """
        idx = 0
        length = len(content)

        
        # Compile pattern for performance
        # Pattern: : \s* \(
        obj_start_pattern = re.compile(r':\s*\(')
        
        while idx < length:
            # Search for top-level object start using compiled regex with pos
            # This avoids creating a substring copy of content[idx:]
            match_start = obj_start_pattern.search(content, idx)
            if not match_start:
                break
            
            # Absolute positions (match.start() is absolute when using pattern.search)
            start_marker = match_start.start()
            match_end_absolute = match_start.end()
            
            # Extract Name
            # The name is immediately after the match
            name_start = match_end_absolute
            
            # Check for quoted name
            # : ("Group Name" ...)
            if name_start < length and content[name_start] == '"':
                quote_end = content.find('"', name_start + 1)
                if quote_end != -1:
                    obj_name = content[name_start:quote_end+1].strip('"')
                    # Find next separator after the quote
                    name_end = quote_end + 1
                else:
                    # Fallback
                    obj_name = content[name_start:]
                    name_end = length
            else:
                # Find next separator
                # usually `Name` then whitespace or newline
                name_end = name_start
                while name_end < length and content[name_end] not in (' ', '\n', '\t', '\r', '(', ')'):
                    name_end += 1
            
                obj_name = content[name_start:name_end]
            
            # Find matching closing paren for this block
            # The block starts at `(` which is at match_end_absolute - 1
            paren_start_pos = match_end_absolute - 1
            block_end = self._find_closing_paren(content, paren_start_pos)
            
            if block_end == -1:
                print(f"[ERROR] Unbalanced parenthesis starting at {paren_start_pos} for object {obj_name}")
                break # Error
            
            # Extract block content
            # We still need to slice here to pass to _extract_attributes_flat, but this is a smaller chunk
            block_content = content[start_marker:block_end+1]
            
            # Parse attributes within this block -> Flattened Dict
            try:
                attributes = self._extract_attributes_flat(block_content)
            except Exception as e:
                print(f"[ERROR] Failed to extract attributes for object {obj_name} at {start_marker}: {e}")
                attributes = {}
            
            yield obj_name, attributes, block_content
            
            idx = block_end + 1

    def _find_closing_paren(self, content: str, start_index: int) -> int:
        depth = 0
        in_quote = False
        quote_char = '"'
        
        for i in range(start_index, len(content)):
            char = content[i]
            
            if char == '"':
                in_quote = not in_quote
            
            if not in_quote:
                if char == '(':
                    depth += 1
                elif char == ')':
                    depth -= 1
                    if depth == 0:
                        return i
        return -1

    def _extract_attributes_flat(self, content: str) -> Dict[str, str]:
        """
        Extracts key-values like `:key (value)` from the block.
        Ignores deeply nested structures for performance, focusing on direct attributes.
        """
        attrs = {}
        # Regex to find direct children attributes: :key (value)
        # We need to be careful not to match nested objects like : (Child ... )
        
        # Matches `:key (value)` where value has no parens (leaf)
        # This covers `ipaddr`, `netmask`, `type`, `color` etc.
        # Use [^()]* (not +) to also capture empty values like :port ()
        pattern = re.compile(r':([a-zA-Z0-9_\-]+)\s*\(([^()]*)\)')
        
        for match in pattern.finditer(content):
            key = match.group(1)
            val = match.group(2).strip()
            attrs[key] = val
            
        return attrs

    def _normalize_cp_port(self, port_str: Optional[str]) -> str:
        """
        Convert Check Point port expressions to FortiGate-compatible port ranges.
        
        Check Point formats:
            - "900"      → "900"        (single port)
            - ">0"       → "1-65535"    (all ports)
            - ">1023"    → "1024-65535" (above N)
            - "<1024"    → "1-1023"     (below N)
            - ""  / None → "1-65535"    (empty = all ports)
        """
        if not port_str or not port_str.strip():
            return '1-65535'
        
        port_str = port_str.strip()
        
        # Handle ">N" — all ports above N
        if port_str.startswith('>'):
            try:
                n = int(port_str[1:])
                if n == 0:
                    return '1-65535'
                return f'{n + 1}-65535'
            except ValueError:
                return '1-65535'
        
        # Handle "<N" — all ports below N
        if port_str.startswith('<'):
            try:
                n = int(port_str[1:])
                if n <= 1:
                    return '1'
                return f'1-{n - 1}'
            except ValueError:
                return '1-65535'
        
        # Normal port or range (e.g., "80", "8000-9000")
        return port_str


    async def parse_policies(self, content: str):
        f = io.StringIO(content)
        reader = csv.DictReader(f)

        if reader.fieldnames:
            # Normalize headers
            reader.fieldnames = [name.strip().replace('"', '') for name in reader.fieldnames]

        rule_order = 0
        for row in reader:
            try:
                # Handle potential empty rows or garbage
                if not row or not any(row.values()):
                    continue

                # Flexible header matching
                name = row.get('Name') or row.get('rule_name') or f"rule_{rule_order}"
                
                # Check for Section
                # If Type column exists and is 'section' (case insensitive)
                row_type = row.get('Type', '').lower()
                if 'section' in row_type:
                    continue
                    
                src = row.get('Source') or row.get('source') or 'Any'
                dst = row.get('Destination') or row.get('destination') or 'Any'
                dst = row.get('Destination') or row.get('destination') or 'Any'
                svc = (row.get('Service') or row.get('service') or 
                       row.get('Service & Application') or row.get('Services & Applications') or 
                       row.get('Service & Applications') or row.get('Services & Application') or 
                       'Any')
                action = row.get('Action') or row.get('action') or 'Drop'
                
                # Heuristic: If Source/Dst/Svc are empty but Name exists, it might be a section header
                if not src and not dst and not svc and name:
                    continue
                
                # Split lists (CheckPoint CSV usually uses ';' or ',')
                src_list = [x.strip() for x in src.split(';') if x.strip()]
                dst_list = [x.strip() for x in dst.split(';') if x.strip()]
                svc_list = [x.strip() for x in svc.split(';') if x.strip()]

                src_refs = [await self._resolve_ref(x, 'network') for x in src_list]
                dst_refs = [await self._resolve_ref(x, 'network') for x in dst_list]
                svc_refs = [await self._resolve_ref(x, 'service') for x in svc_list]

                # Normalize Action
                action_lower = action.lower()
                if 'accept' in action_lower:
                    mapped_action = 'allow'
                elif 'drop' in action_lower or 'block' in action_lower:
                    mapped_action = 'deny'
                elif 'reject' in action_lower:
                    mapped_action = 'deny'
                else:
                    mapped_action = 'deny'

                self.db.add(models.SecurityPolicy(
                    session_id=self.session_id,
                    rule_order=rule_order,
                    name=name,
                    action=mapped_action,
                    src_addresses=src_refs,
                    dst_addresses=dst_refs,
                    services=svc_refs,
                    av_enabled=False,
                    ips_enabled=False,
                    ssl_inspection=False
                ))
                rule_order += 1
            except Exception as e:
                print(f"Error parsing rule {rule_order}: {e}")
                continue # Skip malformed rule
            
        await self.db.commit()

    async def parse_nat(self, content: str):
        # CSV Format: OriginalSource,OriginalDestination,OriginalService,TranslatedSource,TranslatedDestination,TranslatedService
        
        f = io.StringIO(content)
        reader = csv.DictReader(f)
        if reader.fieldnames:
             reader.fieldnames = [name.strip().replace('"', '') for name in reader.fieldnames]

        for row in reader:
            orig_src = row.get('Original Source') or row.get('OriginalSource')
            xlate_src = row.get('Translated Source') or row.get('TranslatedSource')
            
            if not orig_src or not xlate_src:
                continue

            # Sanitize names
            orig_src = orig_src.strip().strip("'").strip('"')
            xlate_src = xlate_src.strip().strip("'").strip('"')
            
            # Detect Hide NAT
            # In Checkpoint CSV, it might be separate columns or implicit in the object name (e.g. "Hide_...")
            # Or check other columns if available (e.g. "Install On" or "Method")
            
            # Simple heuristic: If TranslatedSource is 'Hide' or similar, or if it's a Hide NAT specific object.
            # But usually in CSV export:
            # Method: Hide / Static
            method = row.get('Method') or row.get('method')
            
            is_hide = False
            if method and 'hide' in method.lower():
                is_hide = True
            
            # If xlate_src is 'Hide'
            if xlate_src.lower() == 'hide':
                is_hide = True
            
            # Find Original Object
            obj_id = await self._find_network_object_id(orig_src)
            if obj_id:
                if is_hide:
                     # For Hide NAT, we might set nat_ip to 'dynamic' or reference the gateway interface?
                     # Common practice: set nat_ip to 'dynamic-ip-and-port'
                     nat_value = 'dynamic-ip-and-port'
                else:
                    # Static NAT
                    nat_value = None
                    if re.match(r'^[\d\.]+$', xlate_src):
                        nat_value = xlate_src
                    else:
                        # Resolve xlate object
                        result = await self.db.execute(select(models.NetworkObject).filter_by(session_id=self.session_id, name=xlate_src))
                        xlate_obj = result.scalars().first()
                        if xlate_obj and xlate_obj.value:
                            nat_value = xlate_obj.value
                        else:
                            nat_value = xlate_src 
                
                if nat_value:
                    stmt = select(models.NetworkObject).filter_by(id=obj_id)
                    result = await self.db.execute(stmt)
                    obj_to_update = result.scalars().first()
                    if obj_to_update:
                        obj_to_update.nat_ip = nat_value
                        
        await self.db.commit()

    async def _resolve_ref(self, name, type_hint):
        name = name.strip().strip("'").strip('"') # Clean quoting
        
        if name.lower() in ['any', 'all']:
             return {"name": "any", "type": "any"}

        # Automatic Mapping (Check Point -> FortiGate)
        if type_hint == 'service':
            if name.lower().startswith('echo'):
                name = 'PING'
            elif 'traceroute' in name.lower():
                name = 'TRACEROUTE'

        # In CP, objects are just names. We might not have definitions if we just parsed policy.csv.
        # We will try to find if it exists (maybe parsed from objects.csv earlier), otherwise create placeholder.

        if type_hint == 'network':
            # Check Group
            grp_id = await self._find_network_group_id(name)
            if grp_id:
                return {"name": name, "type": "group", "id": grp_id}

            # Check Object
            obj_id = await self._find_network_object_id(name)
            if obj_id:
                return {"name": name, "type": "object", "id": obj_id}

            # Create Implied Object?
            # Ideally we shouldn't, but to make foreign keys work later or UI display work,
            # we might need to create a dummy object or just return type: raw.
            # Returning type: raw is safest to avoid polluting DB with empty objects.
            return {"name": name, "type": "raw", "value": name}

        elif type_hint == 'service':
            # Check Group
            grp_id = await self._find_service_group_id(name)
            if grp_id:
                return {"name": name, "type": "group", "id": grp_id}

            # Check Object
            # Special handling for mapped services: verify they have correct protocol/port
            # If they exist but are wrong (e.g. created as tcp/any before), update them.
            
            obj_id = await self._find_service_object_id(name)
            
            if obj_id:
                # If name is one of our special forced ones, let's verify/update content?
                # Ideally we check the object itself. 
                # For now, let's just assume if it's PING or TRACEROUTE, we want to ensure it's correct.
                # But _find_service_object_id only returns ID.
                # We can fetch the object or just update it via ID.
                
                if name == 'PING' or 'icmp' in name.lower() or 'info-reply' in name.lower():
                     await self.db.execute(
                         models.ServiceObject.__table__.update()
                         .where(models.ServiceObject.id == obj_id)
                         .values(protocol='icmp', port='any')
                     )
                     await self.db.commit()
                elif name == 'TRACEROUTE':
                     await self.db.execute(
                         models.ServiceObject.__table__.update()
                         .where(models.ServiceObject.id == obj_id)
                         .values(protocol='udp', port='33434-33524')
                     )
                     await self.db.commit()

                # Port values are preserved as-is from the objects file.
                # The FortiGate template handles rendering 'any' as '1-65535'.

                return {"name": name, "type": "object", "id": obj_id}

            # Service not found in objects — try to resolve implied/missing services
            name_lower = name.lower()
            resolved_proto = None
            resolved_port = None

            # 1. Dictionary Lookup
            if name_lower in CHECKPOINT_IMPLIED_SERVICES:
                resolved_proto, resolved_port = CHECKPOINT_IMPLIED_SERVICES[name_lower]

            # 2. Regex: port1234, port464udp, Port_9997UDP
            if not resolved_proto:
                # Matches: port1234, port_1234, Port_1234, Port1234
                m_port = re.match(r'^(?:port|Port)[_]?(\d+)(udp|tcp)?$', name_lower)
                if m_port:
                    resolved_port = m_port.group(1)
                    resolved_proto = m_port.group(2) or 'tcp'
                else:
                     # Matches: Port_9997UDP
                     m_port_suffix = re.match(r'^(?:port|Port)[_]?(\d+)(udp|tcp)$', name, re.IGNORECASE)
                     if m_port_suffix:
                          resolved_port = m_port_suffix.group(1)
                          resolved_proto = m_port_suffix.group(2).lower()

            # 3. Regex: udp-88, TCP-139, tcp587, TCP_16101
            if not resolved_proto:
                # Matches: udp-88, tcp-88, udp_88, tcp_88
                m_dash = re.match(r'^(udp|tcp)[-_](\d+)$', name_lower)
                if m_dash:
                    resolved_proto = m_dash.group(1)
                    resolved_port = m_dash.group(2)
                else:
                    # Matches: tcp587, udp587 (no separator)
                    m_no_sep = re.match(r'^(udp|tcp)(\d+)$', name_lower)
                    if m_no_sep:
                        resolved_proto = m_no_sep.group(1)
                        resolved_port = m_no_sep.group(2)

            # 4. Regex: TCP-3150-3170 (Range)
            if not resolved_proto:
                m_range = re.match(r'^(udp|tcp)-(\d+)-(\d+)$', name_lower)
                if m_range:
                    resolved_proto = m_range.group(1)
                    start_port = m_range.group(2)
                    end_port = m_range.group(3)
                    resolved_port = f"{start_port}-{end_port}"

            if resolved_proto and resolved_port:
                print(f"[INFO] Auto-creating implied service: {name} ({resolved_proto}/{resolved_port})")
                await self._create_service_object(name, resolved_proto, resolved_port)
                # Fetch back the ID
                obj_id = await self._find_service_object_id(name)
                if obj_id:
                    return {"name": name, "type": "object", "id": obj_id}

            # Fallback: Create generic placeholder
            print(f"[WARN] Service not found in objects, creating placeholder: {name}")
            await self._create_service_object(name, "tcp", "any")
            obj_id = await self._find_service_object_id(name)
            if obj_id:
                return {"name": name, "type": "object", "id": obj_id}

            return None

    # --- Helpers ---

    async def _find_network_object_id(self, name):
        result = await self.db.execute(select(models.NetworkObject).filter_by(session_id=self.session_id, name=name))
        obj = result.scalars().first()
        return obj.id if obj else None

    async def _find_network_group_id(self, name):
        result = await self.db.execute(select(models.NetworkGroup).filter_by(session_id=self.session_id, name=name))
        grp = result.scalars().first()
        return grp.id if grp else None

    async def _find_service_group_id(self, name):
         result = await self.db.execute(select(models.ServiceGroup).filter_by(session_id=self.session_id, name=name))
         grp = result.scalars().first()
         return grp.id if grp else None

    async def _find_service_object_id(self, name):
        result = await self.db.execute(select(models.ServiceObject).filter_by(session_id=self.session_id, name=name))
        obj = result.scalars().first()
        return obj.id if obj else None

    async def _create_network_object(self, name, type, value, overwrite=False):
        # Allow overwrites or skip if exists?
        # Check existence first to avoid duplicates
        
        # If overwrite is True, we check if it exists and update it, or delete and recreate
        result = await self.db.execute(select(models.NetworkObject).filter_by(session_id=self.session_id, name=name))
        obj = result.scalars().first()
        
        if obj:
            if overwrite:
                obj.type = type
                obj.value = value
                await self.db.commit()
        else:
            obj = models.NetworkObject(session_id=self.session_id, name=name, type=type, value=value)
            self.db.add(obj)
            await self.db.commit()

    async def _create_service_object(self, name, protocol, port):
        exists = await self._find_service_object_id(name)
        if not exists:
            obj = models.ServiceObject(session_id=self.session_id, name=name, protocol=protocol, port=port)
            self.db.add(obj)
            await self.db.commit()
            print(f"[INFO] Created service object: {name} ({protocol}/{port})")

    async def _ensure_network_group(self, name):
        # Clean up conflicting NetworkObject if exists (placeholder promotion)
        result_obj = await self.db.execute(select(models.NetworkObject).filter_by(session_id=self.session_id, name=name))
        obj = result_obj.scalars().first()
        if obj:
            print(f"[INFO] Promoting NetworkObject {name} to NetworkGroup")
            await self.db.delete(obj)
            await self.db.commit()

        result = await self.db.execute(select(models.NetworkGroup).filter_by(session_id=self.session_id, name=name))
        exists = result.scalars().first()
        if not exists:
            self.db.add(models.NetworkGroup(session_id=self.session_id, name=name))
            await self.db.commit()

    async def _ensure_service_group(self, name):
        # Clean up conflicting ServiceObject (placeholder promotion)
        result_obj = await self.db.execute(select(models.ServiceObject).filter_by(session_id=self.session_id, name=name))
        obj = result_obj.scalars().first()
        if obj:
            print(f"[INFO] Promoting ServiceObject {name} to ServiceGroup")
            await self.db.delete(obj)
            await self.db.commit()

        result = await self.db.execute(select(models.ServiceGroup).filter_by(session_id=self.session_id, name=name))
        exists = result.scalars().first()
        if not exists:
            self.db.add(models.ServiceGroup(session_id=self.session_id, name=name))
            await self.db.commit()

    async def _add_member_to_net_group(self, group_name, member_name, is_group_ref=False):
        result_grp = await self.db.execute(select(models.NetworkGroup).filter_by(session_id=self.session_id, name=group_name))
        group = result_grp.scalars().first()
        if not group:
            return
        if is_group_ref:
            result_sub = await self.db.execute(select(models.NetworkGroup).filter_by(session_id=self.session_id, name=member_name))
            sub = result_sub.scalars().first()
            if sub:
                self.db.add(models.NetworkGroupMember(group_id=group.id, member_group_id=sub.id))
        else:
            result_obj = await self.db.execute(select(models.NetworkObject).filter_by(session_id=self.session_id, name=member_name))
            obj = result_obj.scalars().first()
            if obj:
                self.db.add(models.NetworkGroupMember(group_id=group.id, member_object_id=obj.id))
        await self.db.commit()

    async def _resolve_network_group_members(self):
        """
        Process deferred network group memberships.
        """
        for group_name, member_name in self.network_group_mapping:
            # Check Object
            result_obj = await self.db.execute(select(models.NetworkObject).filter_by(session_id=self.session_id, name=member_name))
            obj = result_obj.scalars().first()
            
            if obj:
                await self._add_member_to_net_group(group_name, member_name, is_group_ref=False)
            else:
                # Check Group
                result_grp = await self.db.execute(select(models.NetworkGroup).filter_by(session_id=self.session_id, name=member_name))
                grp = result_grp.scalars().first()
                if grp:
                    await self._add_member_to_net_group(group_name, member_name, is_group_ref=True)
                else:
                    # Member not found. Create raw object.
                    await self._create_network_object(member_name, "raw", "missing")
                    await self._add_member_to_net_group(group_name, member_name, is_group_ref=False)

    async def _resolve_service_group_members(self):
        """
        Process deferred service group memberships.
        """
        for group_name, member_name in self.service_group_mapping:
            # Check Object
            result_obj = await self.db.execute(select(models.ServiceObject).filter_by(session_id=self.session_id, name=member_name))
            obj = result_obj.scalars().first()
            
            if obj:
                await self._add_member_to_srv_group(group_name, member_name, is_group_ref=False)
            else:
                # Check Group
                result_grp = await self.db.execute(select(models.ServiceGroup).filter_by(session_id=self.session_id, name=member_name))
                grp = result_grp.scalars().first()
                if grp:
                    await self._add_member_to_srv_group(group_name, member_name, is_group_ref=True)
                else:
                    # Member not found. Create raw service object.
                    # Default to tcp/any or something to indicate missing
                    # Or just create generic service
                    await self._create_service_object(member_name, "tcp", "any") 
                    await self._add_member_to_srv_group(group_name, member_name, is_group_ref=False)

    async def _add_member_to_srv_group(self, group_name, member_name, is_group_ref=False):
        result_grp = await self.db.execute(select(models.ServiceGroup).filter_by(session_id=self.session_id, name=group_name))
        group = result_grp.scalars().first()
        if not group:
            return
        if is_group_ref:
            result_sub = await self.db.execute(select(models.ServiceGroup).filter_by(session_id=self.session_id, name=member_name))
            sub = result_sub.scalars().first()
            if sub:
                self.db.add(models.ServiceGroupMember(group_id=group.id, member_group_id=sub.id))
        else:
            result_obj = await self.db.execute(select(models.ServiceObject).filter_by(session_id=self.session_id, name=member_name))
            obj = result_obj.scalars().first()
            if obj:
                self.db.add(models.ServiceGroupMember(group_id=group.id, member_object_id=obj.id))
        await self.db.commit()
