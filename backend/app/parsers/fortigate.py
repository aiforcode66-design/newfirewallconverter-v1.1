import re
from typing import List, Dict, Any, Optional
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app import models
from .base import BaseParser

class FortiGateParser(BaseParser):
    """
    Parses FortiOS configuration.
    Handles: config firewall address, config firewall addrgrp,
             config firewall service custom, config firewall service group,
             config firewall policy
    """
    async def parse(self, config_text: str):
        await self.parse_objects(config_text)
        await self.parse_groups(config_text)
        await self.parse_policies(config_text)

    async def parse_objects(self, config_text: str):
        await self._parse_firewall_address(config_text)
        await self._parse_firewall_service_custom(config_text)

    async def _parse_firewall_address(self, config_text: str):
        """Parse 'config firewall address' blocks."""
        block = self._extract_config_block(config_text, 'config firewall address')
        if not block:
            return

        entries = self._split_edit_blocks(block)
        for name, body in entries:
            obj_type = 'host'
            value = ''

            # Logic remains same, just async DB calls where needed (none here yet)
            type_match = re.search(r'set type (\S+)', body)
            if type_match:
                fgt_type = type_match.group(1)
                if fgt_type == 'ipmask':
                    subnet_match = re.search(r'set subnet ([\d\.]+) ([\d\.]+)', body)
                    if subnet_match:
                        value = f"{subnet_match.group(1)}/{subnet_match.group(2)}"
                        if subnet_match.group(2) == '255.255.255.255':
                            obj_type = 'host'
                        else:
                            obj_type = 'network'
                elif fgt_type == 'iprange':
                    start = re.search(r'set start-ip ([\d\.]+)', body)
                    end = re.search(r'set end-ip ([\d\.]+)', body)
                    if start and end:
                        obj_type = 'range'
                        value = f"{start.group(1)}-{end.group(1)}"
                elif fgt_type == 'fqdn':
                    fqdn_match = re.search(r'set fqdn ["\']?(\S+?)["\']?$', body, re.MULTILINE)
                    if fqdn_match:
                        obj_type = 'fqdn'
                        value = fqdn_match.group(1).strip('"').strip("'")
            else:
                subnet_match = re.search(r'set subnet ([\d\.]+) ([\d\.]+)', body)
                if subnet_match:
                    value = f"{subnet_match.group(1)}/{subnet_match.group(2)}"
                    if subnet_match.group(2) == '255.255.255.255':
                        obj_type = 'host'
                    else:
                        obj_type = 'network'

            if value:
                await self._create_network_object(name, obj_type, value)

    async def _parse_firewall_service_custom(self, config_text: str):
        """Parse 'config firewall service custom' blocks."""
        block = self._extract_config_block(config_text, 'config firewall service custom')
        if not block:
            return

        entries = self._split_edit_blocks(block)
        for name, body in entries:
            proto = 'tcp'
            port = 'any'

            proto_match = re.search(r'set protocol (TCP/UDP/SCTP|ICMP|IP)', body)
            if proto_match:
                p = proto_match.group(1)
                if p == 'ICMP':
                    proto = 'icmp'
                elif p == 'IP':
                    proto = 'ip'

            tcp_port = re.search(r'set tcp-portrange (\S+)', body)
            udp_port = re.search(r'set udp-portrange (\S+)', body)

            if tcp_port:
                proto = 'tcp'
                port = tcp_port.group(1)
            elif udp_port:
                proto = 'udp'
                port = udp_port.group(1)

            await self._create_service_object(name, proto, port)

    async def parse_groups(self, config_text: str):
        await self._parse_address_groups(config_text)
        await self._parse_service_groups(config_text)

    async def _parse_address_groups(self, config_text: str):
        block = self._extract_config_block(config_text, 'config firewall addrgrp')
        if not block:
            return

        entries = self._split_edit_blocks(block)
        for name, body in entries:
            await self._ensure_network_group(name)
            member_match = re.search(r'set member (.+)', body)
            if member_match:
                members_str = member_match.group(1)
                members = [m.strip().strip('"') for m in members_str.split()]
                for member_name in members:
                    # Async query
                    result = await self.db.execute(
                        select(models.NetworkGroup).filter_by(
                            session_id=self.session_id, name=member_name
                        )
                    )
                    grp = result.scalars().first()
                    
                    if grp:
                        await self._add_member_to_net_group(name, member_name, is_group_ref=True)
                    else:
                        await self._add_member_to_net_group(name, member_name, is_group_ref=False)

    async def _parse_service_groups(self, config_text: str):
        block = self._extract_config_block(config_text, 'config firewall service group')
        if not block:
            return

        entries = self._split_edit_blocks(block)
        for name, body in entries:
            await self._ensure_service_group(name)
            member_match = re.search(r'set member (.+)', body)
            if member_match:
                members_str = member_match.group(1)
                members = [m.strip().strip('"') for m in members_str.split()]
                for member_name in members:
                    result = await self.db.execute(
                        select(models.ServiceGroup).filter_by(
                            session_id=self.session_id, name=member_name
                        )
                    )
                    grp = result.scalars().first()
                    
                    if grp:
                        await self._add_member_to_srv_group(name, member_name, is_group_ref=True)
                    else:
                        await self._add_member_to_srv_group(name, member_name, is_group_ref=False)

    async def parse_policies(self, config_text: str):
        block = self._extract_config_block(config_text, 'config firewall policy')
        if not block:
            return

        entries = self._split_edit_blocks(block)
        rule_order = 0

        for name, body in entries:
            action_match = re.search(r'set action (\w+)', body)
            action = action_match.group(1) if action_match else 'deny'
            action = 'permit' if action == 'accept' else 'deny'

            srcintf = self._extract_set_list(body, 'srcintf')
            dstintf = self._extract_set_list(body, 'dstintf')
            srcaddr = self._extract_set_list(body, 'srcaddr')
            dstaddr = self._extract_set_list(body, 'dstaddr')
            service = self._extract_set_list(body, 'service')

            src_refs = await self._resolve_address_refs(srcaddr)
            dst_refs = await self._resolve_address_refs(dstaddr)
            svc_refs = await self._resolve_service_refs(service)

            # UTM profiles
            av = bool(re.search(r'set av-profile', body))
            ips = bool(re.search(r'set ips-sensor', body))
            url_filter = None
            url_match = re.search(r'set webfilter-profile ["\']?(\S+?)["\']?$', body, re.MULTILINE)
            if url_match:
                url_filter = url_match.group(1).strip('"')
            ssl = bool(re.search(r'set ssl-ssh-profile', body))

            self.db.add(models.SecurityPolicy(
                session_id=self.session_id,
                rule_order=rule_order,
                name=name,
                action=action,
                src_zones=srcintf,
                dst_zones=dstintf,
                src_addresses=src_refs,
                dst_addresses=dst_refs,
                services=svc_refs,
                av_enabled=av,
                ips_enabled=ips,
                url_filter_profile=url_filter,
                ssl_inspection=ssl,
            ))
            rule_order += 1

        await self.db.commit()

    # --- Helpers ---
    def _extract_config_block(self, text: str, block_name: str) -> Optional[str]:
        # Helper logic remains sync (parsing text)
        pattern = re.compile(
            rf'^{re.escape(block_name)}\s*$\n(.*?)^end\s*$',
            re.MULTILINE | re.DOTALL
        )
        match = pattern.search(text)
        return match.group(1) if match else None

    def _split_edit_blocks(self, block_text: str):
        entries = []
        pattern = re.compile(
            r'^\s*edit\s+["\']?(\S+?)["\']?\s*$\n(.*?)^\s*next\s*$',
            re.MULTILINE | re.DOTALL
        )
        for match in pattern.finditer(block_text):
            name = match.group(1).strip('"').strip("'")
            body = match.group(2)
            entries.append((name, body))
        return entries

    def _extract_set_list(self, body: str, field: str):
        match = re.search(rf'set {field} (.+)', body)
        if match:
            return [m.strip().strip('"') for m in match.group(1).split()]
        return []

    async def _resolve_address_refs(self, names):
        refs = []
        for name in names:
            if name.lower() == 'all':
                refs.append({"name": "any", "type": "any"})
                continue
            
            result_grp = await self.db.execute(
                select(models.NetworkGroup).filter_by(
                session_id=self.session_id, name=name
                )
            )
            grp = result_grp.scalars().first()
            
            if grp:
                refs.append({"name": name, "type": "group", "id": grp.id})
            else:
                result_obj = await self.db.execute(
                    select(models.NetworkObject).filter_by(
                        session_id=self.session_id, name=name
                    )
                )
                obj = result_obj.scalars().first()
                if obj:
                    refs.append({"name": name, "type": "object", "id": obj.id})
                else:
                    refs.append({"name": name, "type": "unknown"})
        return refs

    async def _resolve_service_refs(self, names):
        refs = []
        for name in names:
            if name.upper() == 'ALL':
                refs.append({"name": "any", "type": "any"})
                continue
            
            result_grp = await self.db.execute(
                select(models.ServiceGroup).filter_by(
                    session_id=self.session_id, name=name
                )
            )
            grp = result_grp.scalars().first()

            if grp:
                refs.append({"name": name, "type": "group", "id": grp.id})
            else:
                result_obj = await self.db.execute(
                    select(models.ServiceObject).filter_by(
                        session_id=self.session_id, name=name
                    )
                )
                obj = result_obj.scalars().first()
                
                if obj:
                    refs.append({"name": name, "type": "object", "id": obj.id})
                else:
                    refs.append({"name": name, "type": "unknown"})
        return refs

    async def _create_network_object(self, name, type, value):
        obj = models.NetworkObject(session_id=self.session_id, name=name, type=type, value=value)
        self.db.add(obj)
        await self.db.commit()

    async def _create_service_object(self, name, protocol, port):
        obj = models.ServiceObject(session_id=self.session_id, name=name, protocol=protocol, port=port)
        self.db.add(obj)
        await self.db.commit()

    async def _ensure_network_group(self, name):
        result = await self.db.execute(select(models.NetworkGroup).filter_by(session_id=self.session_id, name=name))
        exists = result.scalars().first()
        if not exists:
            self.db.add(models.NetworkGroup(session_id=self.session_id, name=name))
            await self.db.commit()

    async def _ensure_service_group(self, name):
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
            subgroup = result_sub.scalars().first()
            if subgroup:
                self.db.add(models.NetworkGroupMember(group_id=group.id, member_group_id=subgroup.id))
        else:
            result_obj = await self.db.execute(select(models.NetworkObject).filter_by(session_id=self.session_id, name=member_name))
            obj = result_obj.scalars().first()
            if obj:
                self.db.add(models.NetworkGroupMember(group_id=group.id, member_object_id=obj.id))
        await self.db.commit()

    async def _add_member_to_srv_group(self, group_name, member_name, is_group_ref=False):
        result_grp = await self.db.execute(select(models.ServiceGroup).filter_by(session_id=self.session_id, name=group_name))
        group = result_grp.scalars().first()
        if not group:
            return
        if is_group_ref:
            result_sub = await self.db.execute(select(models.ServiceGroup).filter_by(session_id=self.session_id, name=member_name))
            subgroup = result_sub.scalars().first()
            if subgroup:
                self.db.add(models.ServiceGroupMember(group_id=group.id, member_group_id=subgroup.id))
        else:
            result_obj = await self.db.execute(select(models.ServiceObject).filter_by(session_id=self.session_id, name=member_name))
            obj = result_obj.scalars().first()
            if obj:
                self.db.add(models.ServiceGroupMember(group_id=group.id, member_object_id=obj.id))
        await self.db.commit()
