import re
from typing import List, Dict, Any, Optional
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app import models
from .base import BaseParser

class CiscoASAParser(BaseParser):
    async def parse(self, config_text: str):
        await self.parse_objects(config_text)
        await self.parse_groups(config_text)
        await self.parse_policies(config_text)
    
    async def parse_objects(self, config_text: str):
        lines = config_text.splitlines()
        current_obj_name = None
        current_obj_type = None # 'network' or 'service'
        
        for line in lines:
            line = line.strip()
            
            # object network NAME
            match_net_obj = re.match(r'^object network ([\w\.-]+)', line)
            if match_net_obj:
                current_obj_name = match_net_obj.group(1)
                current_obj_type = 'network'
                continue
                
            # object service NAME
            match_srv_obj = re.match(r'^object service ([\w\.-]+)', line)
            if match_srv_obj:
                current_obj_name = match_srv_obj.group(1)
                current_obj_type = 'service'
                continue

            # Within object block
            if current_obj_name and current_obj_type == 'network':
                # subnet 10.0.0.0 255.0.0.0
                match_subnet = re.match(r'^subnet ([\d\.]+) ([\d\.]+)', line)
                if match_subnet:
                    await self._create_network_object(current_obj_name, 'network', f"{match_subnet.group(1)}/{match_subnet.group(2)}")
                    current_obj_name = None
                    continue
                
                # host 1.2.3.4
                match_host = re.match(r'^host ([\d\.]+)', line)
                if match_host:
                    await self._create_network_object(current_obj_name, 'host', match_host.group(1))
                    current_obj_name = None
                    continue
                    
                # range 1.1.1.1 1.1.1.5
                match_range = re.match(r'^range ([\d\.]+) ([\d\.]+)', line)
                if match_range:
                    await self._create_network_object(current_obj_name, 'range', f"{match_range.group(1)}-{match_range.group(2)}")
                    current_obj_name = None
                    continue
                
                # fqdn example.com
                match_fqdn_simple = re.match(r'^fqdn (\S+)', line)
                if match_fqdn_simple:
                    await self._create_network_object(current_obj_name, 'fqdn', match_fqdn_simple.group(1))
                    current_obj_name = None
                    continue

            if current_obj_name and current_obj_type == 'service':
                # service tcp destination eq 80
                if line.startswith('service '):
                    parts = line.split()
                    proto = parts[1] # tcp, udp, icmp, ip
                    port_val = "any"
                    
                    if 'eq' in parts:
                        idx = parts.index('eq')
                        if idx + 1 < len(parts):
                            port_val = parts[idx+1]
                    elif 'range' in parts:
                         idx = parts.index('range')
                         if idx + 2 < len(parts):
                             port_val = f"{parts[idx+1]}-{parts[idx+2]}"
                    
                    await self._create_service_object(current_obj_name, proto, port_val)
                    current_obj_name = None
                    continue

    async def parse_groups(self, config_text: str):
        lines = config_text.splitlines()
        current_group_name = None
        current_group_type = None
        
        for line in lines:
            line = line.strip()
            
            # object-group network NAME
            match_net_grp = re.match(r'^object-group network ([\w\.-]+)', line)
            if match_net_grp:
                current_group_name = match_net_grp.group(1)
                current_group_type = 'network'
                await self._ensure_network_group(current_group_name)
                continue
            
            # object-group service NAME
            match_srv_grp = re.match(r'^object-group service ([\w\.-]+)', line)
            if match_srv_grp:
                current_group_name = match_srv_grp.group(1)
                current_group_type = 'service'
                await self._ensure_service_group(current_group_name)
                continue
                
            if current_group_name:
                if current_group_type == 'network':
                    if line.startswith('network-object object '):
                        obj_name = line.split()[-1]
                        await self._add_member_to_net_group(current_group_name, obj_name, is_group_ref=False)
                    elif line.startswith('group-object '):
                        grp_name = line.split()[-1]
                        await self._add_member_to_net_group(current_group_name, grp_name, is_group_ref=True)
                    elif line.startswith('network-object host '):
                        val = line.split()[-1]
                        obj_name = f"host_{val}"
                        await self._create_network_object(obj_name, 'host', val)
                        await self._add_member_to_net_group(current_group_name, obj_name, is_group_ref=False)
                    elif re.match(r'^network-object [\d\.]+\s+[\d\.]+', line):
                        parts = line.split()
                        ip_addr = parts[1]
                        mask = parts[2]
                        obj_name = f"sub_{ip_addr}_{mask}"
                        await self._create_network_object(obj_name, 'network', f"{ip_addr}/{mask}")
                        await self._add_member_to_net_group(current_group_name, obj_name, is_group_ref=False)
                
                if current_group_type == 'service':
                    if line.startswith('service-object object '):
                        obj_name = line.split()[-1]
                        await self._add_member_to_srv_group(current_group_name, obj_name, is_group_ref=False)
                    elif line.startswith('group-object '):
                        grp_name = line.split()[-1]
                        await self._add_member_to_srv_group(current_group_name, grp_name, is_group_ref=True)

    async def parse_policies(self, config_text: str):
        lines = config_text.splitlines()
        rule_order = 0
        
        for line in lines:
            line = line.strip()
            # access-list NAME extended permit tcp ...
            match_acl = re.match(r'^access-list ([\w\.-]+) extended (permit|deny) (\w+) (.*)', line)
            if match_acl:
                acl_name = match_acl.group(1)
                action = match_acl.group(2)
                proto = match_acl.group(3)
                rest = match_acl.group(4)
                
                src_refs = []
                dst_refs = []
                svc_refs = []
                
                tokens = rest.split()
                idx = 0
                
                # Parse Source and Dest
                src_val, idx = await self._extract_address(tokens, idx)
                dst_val, idx = await self._extract_address(tokens, idx)
                
                svc_val = [{"name": proto, "type": "protocol"}]
                if proto == 'object-group':
                    # First token is service group name
                     svc_name = tokens[0]
                     svc_id = await self._find_service_group_id(svc_name)
                     svc_val = [{"name": svc_name, "type": "group", "id": svc_id}]
                     idx = 1
                     # Re-parse src/dst because offset was wrong if proto is object-group
                     # Actually, if proto is object-group, structure is: access-list ... object-group SVC src dst
                     # So our previous src/dst parse was on tokens starting at index 0 which was SVC group name.
                     # We need to restart parsing tokens for src/dst from index 1.
                     src_val, idx = await self._extract_address(tokens, idx)
                     dst_val, idx = await self._extract_address(tokens, idx)
                else:
                    # tcp/udp/ip
                    if idx < len(tokens) and tokens[idx] == 'eq':
                        port = tokens[idx+1]
                        svc_name = f"{proto}_{port}"
                        await self._ensure_service_object(svc_name, proto, port)
                        svc_id = await self._find_service_object_id(svc_name)
                        svc_val = [{"name": svc_name, "type": "object", "id": svc_id}]
                        idx += 2
                    elif idx < len(tokens) and tokens[idx] == 'range':
                        port_start = tokens[idx+1]
                        port_end = tokens[idx+2]
                        port_range = f"{port_start}-{port_end}"
                        svc_name = f"{proto}_{port_start}_{port_end}"
                        await self._ensure_service_object(svc_name, proto, port_range)
                        svc_id = await self._find_service_object_id(svc_name)
                        svc_val = [{"name": svc_name, "type": "object", "id": svc_id}]
                        idx += 3
                
                self.db.add(models.SecurityPolicy(
                    session_id=self.session_id,
                    rule_order=rule_order,
                    name=acl_name,
                    action=action,
                    src_addresses=src_val,
                    dst_addresses=dst_val,
                    services=svc_val,
                    av_enabled=False,
                    ips_enabled=False,
                    ssl_inspection=False
                ))
                rule_order += 1
        
        await self.db.commit()

    async def _extract_address(self, tokens, idx):
        if idx >= len(tokens):
            return [], idx
            
        token = tokens[idx]
        if token == 'any' or token == 'any4':
            return [{"name": "any", "type": "any"}], idx + 1
        elif token == 'host':
            val = tokens[idx+1]
            return [{"name": val, "type": "host", "value": val}], idx + 2
        elif token == 'object':
            name = tokens[idx+1]
            obj_id = await self._find_network_object_id(name)
            return [{"name": name, "type": "object", "id": obj_id}], idx + 2
        elif token == 'object-group':
            name = tokens[idx+1]
            grp_id = await self._find_network_group_id(name)
            return [{"name": name, "type": "group", "id": grp_id}], idx + 2
        
        if re.match(r'^\d+\.\d+\.\d+\.\d+$', token) and idx + 1 < len(tokens) and re.match(r'^\d+\.\d+\.\d+\.\d+$', tokens[idx+1]):
            ip_addr = token
            mask = tokens[idx+1]
            obj_name = f"sub_{ip_addr}_{mask}"
            await self._create_network_object(obj_name, 'network', f"{ip_addr}/{mask}")
            obj_id = await self._find_network_object_id(obj_name)
            return [{"name": obj_name, "type": "object", "id": obj_id}], idx + 2
        
        return [{"name": "unknown", "type": "raw", "value": token}], idx + 1

    # --- Helpers ---
    async def _create_network_object(self, name, type, value):
        obj = models.NetworkObject(
            session_id=self.session_id,
            name=name,
            type=type,
            value=value
        )
        self.db.add(obj)
        await self.db.commit()

    async def _create_service_object(self, name, protocol, port):
        obj = models.ServiceObject(
            session_id=self.session_id,
            name=name,
            protocol=protocol,
            port=port
        )
        self.db.add(obj)
        await self.db.commit()
    
    async def _ensure_network_group(self, name):
        result = await self.db.execute(select(models.NetworkGroup).filter_by(session_id=self.session_id, name=name))
        exists = result.scalars().first()
        if not exists:
            grp = models.NetworkGroup(session_id=self.session_id, name=name)
            self.db.add(grp)
            await self.db.commit()

    async def _ensure_service_group(self, name):
        result = await self.db.execute(select(models.ServiceGroup).filter_by(session_id=self.session_id, name=name))
        exists = result.scalars().first()
        if not exists:
            grp = models.ServiceGroup(session_id=self.session_id, name=name)
            self.db.add(grp)
            await self.db.commit()

    async def _add_member_to_net_group(self, group_name, member_name, is_group_ref=False):
        result_grp = await self.db.execute(select(models.NetworkGroup).filter_by(session_id=self.session_id, name=group_name))
        group = result_grp.scalars().first()
        if not group: return
            
        if is_group_ref:
            result_sub = await self.db.execute(select(models.NetworkGroup).filter_by(session_id=self.session_id, name=member_name))
            subgroup = result_sub.scalars().first()
            if subgroup:
                assoc = models.NetworkGroupMember(group_id=group.id, member_group_id=subgroup.id)
                self.db.add(assoc)
        else:
            result_obj = await self.db.execute(select(models.NetworkObject).filter_by(session_id=self.session_id, name=member_name))
            obj = result_obj.scalars().first()
            if obj:
                assoc = models.NetworkGroupMember(group_id=group.id, member_object_id=obj.id)
                self.db.add(assoc)
        await self.db.commit()

    async def _add_member_to_srv_group(self, group_name, member_name, is_group_ref=False):
        result_grp = await self.db.execute(select(models.ServiceGroup).filter_by(session_id=self.session_id, name=group_name))
        group = result_grp.scalars().first()
        if not group: return
        
        if is_group_ref:
            result_sub = await self.db.execute(select(models.ServiceGroup).filter_by(session_id=self.session_id, name=member_name))
            subgroup = result_sub.scalars().first()
            if subgroup:
                assoc = models.ServiceGroupMember(group_id=group.id, member_group_id=subgroup.id)
                self.db.add(assoc)
        else:
            result_obj = await self.db.execute(select(models.ServiceObject).filter_by(session_id=self.session_id, name=member_name))
            obj = result_obj.scalars().first()
            if obj:
                assoc = models.ServiceGroupMember(group_id=group.id, member_object_id=obj.id)
                self.db.add(assoc)
        await self.db.commit()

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

    async def _ensure_service_object(self, name, protocol, port):
        result = await self.db.execute(select(models.ServiceObject).filter_by(session_id=self.session_id, name=name))
        exists = result.scalars().first()
        if not exists:
            await self._create_service_object(name, protocol, port)

    async def _find_service_object_id(self, name):
        result = await self.db.execute(select(models.ServiceObject).filter_by(session_id=self.session_id, name=name))
        obj = result.scalars().first()
        return obj.id if obj else None
