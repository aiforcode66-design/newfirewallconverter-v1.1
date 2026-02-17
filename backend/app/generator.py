"""
Generator Engine — resolves recursive groups via CTE and renders Jinja2 templates.
"""
from sqlalchemy import text, select
from sqlalchemy.ext.asyncio import AsyncSession
from jinja2 import Environment, FileSystemLoader, select_autoescape
from pathlib import Path
from app import models

TEMPLATE_DIR = Path(__file__).parent / "templates"

env = Environment(
    loader=FileSystemLoader(str(TEMPLATE_DIR)),
    autoescape=select_autoescape([]),
    trim_blocks=True,
    lstrip_blocks=True,
)


async def resolve_network_group_members(db: AsyncSession, group_id: int):
    """
    Recursive CTE to flatten all network group members (including nested groups)
    into a list of NetworkObject rows.
    """
    sql = text("""
        WITH RECURSIVE group_tree AS (
            -- Base case: direct object members
            SELECT
                ngm.group_id,
                ngm.member_object_id,
                ngm.member_group_id
            FROM network_group_members ngm
            WHERE ngm.group_id = :gid

            UNION ALL

            -- Recursive case: members of nested groups
            SELECT
                ngm2.group_id,
                ngm2.member_object_id,
                ngm2.member_group_id
            FROM network_group_members ngm2
            INNER JOIN group_tree gt ON ngm2.group_id = gt.member_group_id
        )
        SELECT DISTINCT no.id, no.name, no.type, no.value
        FROM group_tree gt
        INNER JOIN network_objects no ON no.id = gt.member_object_id
        WHERE gt.member_object_id IS NOT NULL
    """)
    result = await db.execute(sql, {"gid": group_id})
    return [{"id": r[0], "name": r[1], "type": r[2], "value": r[3]} for r in result]


async def resolve_service_group_members(db: AsyncSession, group_id: int):
    """
    Recursive CTE to flatten all service group members (including nested groups)
    into a list of ServiceObject rows.
    """
    sql = text("""
        WITH RECURSIVE group_tree AS (
            SELECT
                sgm.group_id,
                sgm.member_object_id,
                sgm.member_group_id
            FROM service_group_members sgm
            WHERE sgm.group_id = :gid

            UNION ALL

            SELECT
                sgm2.group_id,
                sgm2.member_object_id,
                sgm2.member_group_id
            FROM service_group_members sgm2
            INNER JOIN group_tree gt ON sgm2.group_id = gt.member_group_id
        )
        SELECT DISTINCT so.id, so.name, so.protocol, so.port
        FROM group_tree gt
        INNER JOIN service_objects so ON so.id = gt.member_object_id
        WHERE gt.member_object_id IS NOT NULL
    """)
    result = await db.execute(sql, {"gid": group_id})
    return [{"id": r[0], "name": r[1], "protocol": r[2], "port": r[3]} for r in result]


async def _resolve_address_list(db: AsyncSession, session_id: str, refs: list):
    """Resolve a list of address references into flat object dicts."""
    resolved = []
    for ref in refs:
        if ref is None:
            continue
        ref_type = ref.get("type", "unknown")
        if ref_type == "any":
            resolved.append({"name": "any", "type": "any", "value": "any"})
        elif ref_type == "object":
            result = await db.execute(select(models.NetworkObject).filter_by(id=ref.get("id")))
            obj = result.scalars().first()
            if obj:
                resolved.append({"name": obj.name, "type": obj.type, "value": obj.value})
            else:
                resolved.append({"name": ref.get("name", "unknown"), "type": "unknown", "value": ""})
        elif ref_type == "group":
            grp_id = ref.get("id")
            if grp_id:
                members = await resolve_network_group_members(db, grp_id)
                resolved.extend(members)
            else:
                resolved.append({"name": ref.get("name", "unknown"), "type": "unknown", "value": ""})
        elif ref_type == "host":
            resolved.append({"name": ref.get("name", ""), "type": "host", "value": ref.get("value", ref.get("name", ""))})
        else:
            resolved.append({"name": ref.get("name", "unknown"), "type": "unknown", "value": ref.get("value", "")})
    return resolved


async def _resolve_service_list(db: AsyncSession, session_id: str, refs: list):
    """Resolve a list of service references into flat object dicts."""
    resolved = []
    for ref in refs:
        if ref is None:
            continue
        ref_type = ref.get("type", "unknown")
        if ref_type == "any":
            resolved.append({"name": "any", "protocol": "ip", "port": "any"})
        elif ref_type == "object":
            result = await db.execute(select(models.ServiceObject).filter_by(id=ref.get("id")))
            obj = result.scalars().first()
            if obj:
                resolved.append({"name": obj.name, "protocol": obj.protocol, "port": obj.port})
            else:
                resolved.append({
                    "name": ref.get("name", "unknown"),
                    "protocol": ref.get("protocol", "ip"),
                    "port": ref.get("port", "any")
                })
        elif ref_type == "group":
            grp_id = ref.get("id")
            if grp_id:
                members = await resolve_service_group_members(db, grp_id)
                resolved.extend(members)
            else:
                resolved.append({
                    "name": ref.get("name", "unknown"),
                    "protocol": ref.get("protocol", "ip"),
                    "port": ref.get("port", "any")
                })
        elif ref_type == "protocol":
            resolved.append({"name": ref.get("name", "ip"), "protocol": ref.get("name", "ip"), "port": "any"})
        elif ref_type == "custom":
            # e.g. tcp/80
            parts = ref.get("name", "ip/any").split("/")
            proto = parts[0] if len(parts) > 0 else "ip"
            port = parts[1] if len(parts) > 1 else "any"
            resolved.append({"name": ref.get("name"), "protocol": proto, "port": port})
        else:
            resolved.append({
                "name": ref.get("name", "unknown"),
                "protocol": ref.get("protocol", "ip"),
                "port": ref.get("port", "any")
            })
    return resolved


async def build_context(
    db: AsyncSession, 
    session_id: str, 
    security_profiles: bool = False,
    enable_av: bool = False,
    enable_ips: bool = False,
    enable_url: bool = False,
    enable_ssl: bool = False
):
    """
    Fetch all policies for a session and resolve all group references
    into flat lists suitable for Jinja2 templates.
    """
    result = await db.execute(select(models.SecurityPolicy).filter_by(
        session_id=session_id
    ).order_by(models.SecurityPolicy.rule_order))
    policies = result.scalars().all()

    # Determine functionality of "Allow/Permit" rules when overrides are requested
    # Legacy support: if security_profiles is True but NO specific flags are set, enable ALL.
    # Otherwise, respect the specific flags.
    legacy_mode = security_profiles and not (enable_av or enable_ips or enable_url or enable_ssl)
    
    override_av = (enable_av or legacy_mode) if security_profiles else False
    override_ips = (enable_ips or legacy_mode) if security_profiles else False
    override_url = (enable_url or legacy_mode) if security_profiles else False
    override_ssl = (enable_ssl or legacy_mode) if security_profiles else False

    rules = []
    name_counts = {}
    for pol in policies:
        src_flat = await _resolve_address_list(db, session_id, pol.src_addresses or [])
        dst_flat = await _resolve_address_list(db, session_id, pol.dst_addresses or [])
        svc_flat = await _resolve_service_list(db, session_id, pol.services or [])

        # When security_profiles toggle is ON, enable profiles on permit rules based on granular flags
        if security_profiles and pol.action in ('permit', 'allow', 'accept'):
            av = override_av
            ips = override_ips
            url_filter = (pol.url_filter_profile or 'default') if override_url else None
            ssl = override_ssl
        else:
            av = pol.av_enabled
            ips = pol.ips_enabled
            url_filter = pol.url_filter_profile
            ssl = pol.ssl_inspection

        # Ensure unique name for target policy
        base_name = pol.name or f"rule_{pol.rule_order}"
        if base_name in name_counts:
            name_counts[base_name] += 1
            unique_name = f"{base_name}_{name_counts[base_name]}"
        else:
            name_counts[base_name] = 0
            unique_name = base_name

        rules.append({
            "rule_order": pol.rule_order,
            "name": unique_name,
            "action": pol.action,
            "src_zones": pol.src_zones or [],
            "dst_zones": pol.dst_zones or [],
            "src_addresses": src_flat,
            "dst_addresses": dst_flat,
            "services": svc_flat,
            "av_enabled": av,
            "ips_enabled": ips,
            "url_filter_profile": url_filter,
            "ssl_inspection": ssl,
        })

    # Also fetch raw objects and groups for templates that need object definitions
    result_no = await db.execute(select(models.NetworkObject).filter_by(session_id=session_id))
    network_objects = result_no.scalars().all()
    
    result_so = await db.execute(select(models.ServiceObject).filter_by(session_id=session_id))
    service_objects = result_so.scalars().all()
    
    result_ng = await db.execute(select(models.NetworkGroup).filter_by(session_id=session_id))
    network_groups = result_ng.scalars().all()
    
    result_sg = await db.execute(select(models.ServiceGroup).filter_by(session_id=session_id))
    service_groups = result_sg.scalars().all()

    # Build group member maps
    net_group_data = []
    for grp in network_groups:
        members = await resolve_network_group_members(db, grp.id)
        net_group_data.append({"name": grp.name, "members": members})

    svc_group_data = []
    for grp in service_groups:
        members = await resolve_service_group_members(db, grp.id)
        svc_group_data.append({"name": grp.name, "members": members})

    return {
        "rules": rules,
        "network_objects": [{"name": o.name, "type": o.type, "value": o.value} for o in network_objects],
        "service_objects": [{"name": o.name, "protocol": o.protocol, "port": o.port} for o in service_objects],
        "network_groups": net_group_data,
        "service_groups": svc_group_data,
    }


def _post_process_fortigate(ctx: dict):
    """
    Apply FortiGate-specific service mappings and injections.
    Also sanitizes object names to replace ':' with 'n'.
    """
    def _sanitize(name: str) -> str:
        if not name: return name
        name = name.strip('"').strip("'")
        return name.replace(':', 'n').replace('(', '_').replace(')', '_')

    # 0. Sanitize all names first
    # Network Objects
    for obj in ctx['network_objects']:
        if obj is None: continue
        obj['name'] = _sanitize(obj['name'])
    
    # Network Groups
    for grp in ctx['network_groups']:
        if grp is None: continue
        grp['name'] = _sanitize(grp['name'])
        for member in grp['members']:
            if member is None: continue
            member['name'] = _sanitize(member['name'])

    # Service Objects
    for obj in ctx['service_objects']:
        if obj is None: continue
        obj['name'] = _sanitize(obj['name'])

    # Service Groups
    for grp in ctx['service_groups']:
        if grp is None: continue
        grp['name'] = _sanitize(grp['name'])
        for member in grp['members']:
            if member is None: continue
            member['name'] = _sanitize(member['name'])

    # Rules
    for rule in ctx['rules']:
        # rule['name'] = _sanitize(rule['name']) # Policy names usually allow colons or are just IDs, but safe to sanitize?
        # Let's sanitize policy name too just in case
        if rule is None: continue
        rule['name'] = _sanitize(rule['name'])
        
        for src in rule['src_addresses']:
            if src is None: continue
            src['name'] = _sanitize(src['name'])
        for dst in rule['dst_addresses']:
            if dst is None: continue
            dst['name'] = _sanitize(dst['name'])
        for svc in rule['services']:
            # Service renaming happens next, but we sanitize the incoming name first
            # However, logic below uses tuple(proto, port) from original, so name change here is fine.
            # BUT, the logic below sets svc['name'] based on rename_map.
            # If we change it here, does it affect lookups?
            # The lookup uses (proto, port), not name. So it is fine.
            if svc is None: continue
            svc['name'] = _sanitize(svc['name'])

    # 1. Renaming map (proto, port) -> NewName
    rename_map = {
        ('tcp', 'www'): 'HTTP',
        ('tcp', '80'): 'HTTP',
        ('tcp', 'https'): 'HTTPS',
        ('tcp', '443'): 'HTTPS',
        ('tcp', 'ssh'): 'SSH',
        ('tcp', '22'): 'SSH',
        ('tcp', 'ftp'): 'FTP',
        ('tcp', '21'): 'FTP',
        ('tcp', 'telnet'): 'TELNET',
        ('tcp', '23'): 'TELNET',
        ('tcp', 'smtp'): 'SMTP',
        ('tcp', '25'): 'SMTP',
        ('tcp', 'pop3'): 'POP3',
        ('tcp', '110'): 'POP3',
        ('tcp', 'imap'): 'IMAP',
        ('tcp', '143'): 'IMAP',
        ('tcp', 'pptp'): 'PPTP',
        ('tcp', '1723'): 'PPTP',
        ('tcp', 'ldaps'): 'LDAPS',
        ('tcp', '636'): 'LDAPS',
        ('tcp', 'ldap'): 'LDAP',
        ('tcp', '389'): 'LDAP',
        ('udp', 'isakmp'): 'IKE',
        ('udp', '500'): 'IKE',
        ('udp', 'ntp'): 'NTP',
        ('udp', '123'): 'NTP',
        ('udp', 'bootps'): 'DHCP',
        ('udp', '67'): 'DHCP',
        ('udp', 'bootpc'): 'DHCP',
        ('udp', '68'): 'DHCP',
        # Custom-ish but standard names users requested
        ('tcp', 'nfs'): 'NFS',
        ('tcp', '2049'): 'NFS',
    }

    # 2. Custom definitions to inject if referenced
    custom_map = {
        ('tcp', 'sunrpc'): 'SUNRPC',
        ('udp', 'sunrpc'): 'SUNRPC',
        ('tcp', '111'): 'SUNRPC',
        ('udp', '111'): 'SUNRPC',
        ('tcp', 'netbios-ssn'): 'NETBIOS-SSN',
        ('udp', 'netbios-ssn'): 'NETBIOS-SSN',
        ('tcp', '139'): 'NETBIOS-SSN',
        ('udp', '139'): 'NETBIOS-SSN',
    }
    
    injected_defs = {
        'SUNRPC': {'name': 'SUNRPC', 'protocol': 'tcp/udp/sctp', 'port': '111', 'tcp_portrange': '111', 'udp_portrange': '111'},
        'NETBIOS-SSN': {'name': 'NETBIOS-SSN', 'protocol': 'tcp/udp/sctp', 'port': '139', 'tcp_portrange': '139', 'udp_portrange': '139'}
    }
    
    # Track which injected services are needed
    needed_injections = set()

    # 3. Name-based service rename for implied/built-in Checkpoint services
    #    These map to FortiGate's built-in DCE-RPC service (no custom definition needed)
    implied_service_rename = {
        # MS Exchange DCE-RPC services
        'MSExchangeDSNSPI': 'DCE-RPC', 'MSExchangeIS': 'DCE-RPC', 'MSExchangeDirRef': 'DCE-RPC',
        'MSExchangeDSRep': 'DCE-RPC', 'MSExchangeMTA': 'DCE-RPC', 'MSExchangeDSXDS': 'DCE-RPC',
        'MSExchangeSysAtt': 'DCE-RPC', 'MSExchangeSysAttPriv': 'DCE-RPC',
        'MSExchangeStoreAdm': 'DCE-RPC', 'MSExchangeADL': 'DCE-RPC',
        'MSExchangeDirRep': 'DCE-RPC', 'MSExchangeIS_Async': 'DCE-RPC',
        # NIS/YP RPC services
        'ypbind': 'DCE-RPC', 'yppasswd': 'DCE-RPC', 'ypserv': 'DCE-RPC',
        'ypupdated': 'DCE-RPC', 'ypxfrd': 'DCE-RPC',
        # NFS RPC services
        'mountd': 'DCE-RPC', 'nfsprog': 'DCE-RPC', 'nlockmgr': 'DCE-RPC', 'pcnfsd': 'DCE-RPC',
        # DCOM / WMI DCE-RPC services
        'DCOM-IWbemLevel1Login': 'DCE-RPC', 'DCOM-IRemUnknown': 'DCE-RPC',
        'IWbemServices': 'DCE-RPC', 'IWbemFetchSmartEnum': 'DCE-RPC',
        'IWbemWCOSmartEnum': 'DCE-RPC', 'IenumWbemClassObject': 'DCE-RPC',
    }

    # Iterate over all rules and services to apply renaming
    for rule in ctx['rules']:
        if rule is None: continue
        for svc in rule['services']:
            if svc is None: continue
            
            # Check name-based implied rename first (DCE-RPC/RPC → FortiGate DCE-RPC)
            svc_name = svc.get('name', '')
            if svc_name in implied_service_rename:
                svc['name'] = implied_service_rename[svc_name]
                continue

            # Normalization
            proto = svc.get('protocol', '').lower()
            port = str(svc.get('port', '')).lower()
            
            # Check custom map first (takes precedence for these specific requests)
            if (proto, port) in custom_map:
                new_name = custom_map[(proto, port)]
                svc['name'] = new_name
                needed_injections.add(new_name)
            elif (proto, port) in rename_map:
                svc['name'] = rename_map[(proto, port)]

    # Apply implied rename to service group members too
    for grp in ctx['service_groups']:
        if grp is None: continue
        for member in grp['members']:
            if member is None: continue
            member_name = member.get('name', '')
            if member_name in implied_service_rename:
                member['name'] = implied_service_rename[member_name]

    # Filter out service objects that match our rename/custom maps
    filtered_services = []
    for obj in ctx['service_objects']:
        if obj is None: continue
        
        # Skip implied services (they map to built-in DCE-RPC)
        if obj.get('name', '') in implied_service_rename:
            continue

        proto = obj.get('protocol', '').lower()
        port = str(obj.get('port', '')).lower()
        
        if (proto, port) in rename_map or (proto, port) in custom_map:
            continue
            
        filtered_services.append(obj)
    
    ctx['service_objects'] = filtered_services

    # Inject definitions into service_objects if they don't exist
    existing_names = {s['name'] for s in ctx['service_objects']}
    for name in needed_injections:
        if name not in existing_names:
            ctx['service_objects'].append(injected_defs[name])

    # ── NEW: Apply the same transformations that the Jinja2 template used to do ──
    # This ensures the data saved to converted_security_policies matches the CLI output.

    # 4. Service wildcard mapping: port='any' → FortiGate built-in names
    wildcard_service_map = {
        'ip': 'ALL',
        'tcp': 'ALL_TCP',
        'udp': 'ALL_UDP',
        'icmp': 'ALL_ICMP',
        'icmp6': 'ALL_ICMP6',
    }

    for rule in ctx['rules']:
        if rule is None: continue
        for svc in rule['services']:
            if svc is None: continue
            port = str(svc.get('port', '')).lower()
            if port == 'any':
                proto = svc.get('protocol', '').lower()
                if proto in wildcard_service_map:
                    svc['name'] = wildcard_service_map[proto]

    # Also apply to service group members
    for grp in ctx['service_groups']:
        if grp is None: continue
        for member in grp['members']:
            if member is None: continue
            port = str(member.get('port', '')).lower()
            if port == 'any':
                proto = member.get('protocol', '').lower()
                if proto in wildcard_service_map:
                    member['name'] = wildcard_service_map[proto]

    # Filter out wildcard service objects from service_objects definitions
    # (they map to FortiGate built-ins, no custom definition needed)
    ctx['service_objects'] = [
        obj for obj in ctx['service_objects']
        if not (str(obj.get('port', '')).lower() == 'any' and obj.get('protocol', '').lower() in wildcard_service_map)
    ]

    # 5. Address normalization: type='any' → name='all' (FortiGate uses "all" not "any")
    for rule in ctx['rules']:
        if rule is None: continue
        for addr in rule['src_addresses']:
            if addr is None: continue
            if addr.get('type', '').lower() == 'any':
                addr['name'] = 'all'
        for addr in rule['dst_addresses']:
            if addr is None: continue
            if addr.get('type', '').lower() == 'any':
                addr['name'] = 'all'

    # 6. Action normalization: permit/allow/accept → 'accept', deny/block/drop/reject → 'deny'
    for rule in ctx['rules']:
        if rule is None: continue
        action = (rule.get('action') or '').lower()
        if action in ('permit', 'allow', 'accept'):
            rule['action'] = 'accept'
        else:
            rule['action'] = 'deny'

    return ctx


async def get_generated_context(
    db: AsyncSession, 
    vendor: str, 
    session_id: str, 
    security_profiles: bool = False,
    enable_av: bool = False,
    enable_ips: bool = False,
    enable_url: bool = False,
    enable_ssl: bool = False
) -> dict:
    """
    Builds the context dictionary for the template.
    Refactored out of generate() to allow API to fetch structured data.
    """
    ctx = await build_context(
        db, 
        session_id, 
        security_profiles=security_profiles, 
        enable_av=enable_av,
        enable_ips=enable_ips,
        enable_url=enable_url,
        enable_ssl=enable_ssl
    )
    
    if vendor.lower() == 'fortigate':
        ctx = _post_process_fortigate(ctx)
        
    return ctx


async def save_conversion_results(db: AsyncSession, session_id: str, rules: list):
    """
    Saves the list of rule dicts to ConvertedSecurityPolicy table.
    Deletes existing entries for the session first.
    """
    # Delete existing
    await db.execute(text("DELETE FROM converted_security_policies WHERE session_id = :sid"), {"sid": session_id})
    
    # Bulk insert
    # We need to map the dict keys to the model columns
    # The keys in 'rules' from build_context are:
    # rule_order, name, action, src_zones, dst_zones, src_addresses, dst_addresses, services, 
    # av_enabled, ips_enabled, url_filter_profile, ssl_inspection
    
    objects = []
    for r in rules:
        obj = models.ConvertedSecurityPolicy(
            session_id=session_id,
            rule_order=r.get('rule_order'),
            name=r.get('name'),
            action=r.get('action'),
            src_zones=r.get('src_zones'),
            dst_zones=r.get('dst_zones'),
            src_addresses=r.get('src_addresses'),
            dst_addresses=r.get('dst_addresses'),
            services=r.get('services'),
            av_enabled=r.get('av_enabled', False),
            ips_enabled=r.get('ips_enabled', False),
            url_filter_profile=r.get('url_filter_profile'),
            ssl_inspection=r.get('ssl_inspection', False)
        )
        objects.append(obj)
    
    if objects:
        db.add_all(objects)
        await db.commit()


async def generate(
    db: AsyncSession, 
    vendor: str, 
    session_id: str, 
    security_profiles: bool = False,
    enable_av: bool = False,
    enable_ips: bool = False,
    enable_url: bool = False,
    enable_ssl: bool = False
) -> tuple:
    """
    Main entry point: build context, save to DB, render template, return CLI string and context.
    Returns (output_str, context_dict).
    """
    template_map = {
        "cisco_asa": "asa.j2",
        "fortigate": "fortigate.j2",
        "palo_alto": "paloalto.j2",
        "checkpoint": "checkpoint.j2",
    }

    template_file = template_map.get(vendor.lower())
    if not template_file:
        raise ValueError(f"Unknown vendor: {vendor}")

    ctx = await get_generated_context(
        db, 
        vendor, 
        session_id, 
        security_profiles=security_profiles,
        enable_av=enable_av,
        enable_ips=enable_ips,
        enable_url=enable_url,
        enable_ssl=enable_ssl
    )
    
    # Save the conversion results to the database
    # This is the "End State" the user wants to see in the Policies tab.
    if 'rules' in ctx:
        await save_conversion_results(db, session_id, ctx['rules'])
        
    template = env.get_template(template_file)
    output = template.render(**ctx)
    return output, ctx
