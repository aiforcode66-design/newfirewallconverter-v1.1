import re
from typing import List, Dict, Any, Optional
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app import models
from .base import BaseParser

class PaloAltoParser(BaseParser):
    """
    Parses PAN-OS set-command configuration.
    Handles: set address, set address-group, set service, set service-group,
             set rulebase security rules
    """
    async def parse(self, config_text: str):
        self.parse_objects(config_text)
        self.parse_groups(config_text)
        self.parse_policies(config_text)

    async def parse_objects(self, config_text: str):
        await self._parse_addresses(config_text)
        await self._parse_services(config_text)

    async def _parse_addresses(self, config_text: str):
        lines = config_text.splitlines()
        for line in lines:
            line = line.strip()
            # set address NAME ip-netmask 10.0.0.0/24
            match = re.match(r'^set address (\S+) ip-netmask ([\d\.\/]+)', line)
            if match:
                name, cidr = match.group(1), match.group(2)
                if '/32' in cidr:
                    await self._create_network_object(name, 'host', cidr.replace('/32', ''))
                else:
                    await self._create_network_object(name, 'network', cidr)
                continue

            # set address NAME ip-range 1.1.1.1-1.1.1.5
            match = re.match(r'^set address (\S+) ip-range ([\d\.\-]+)', line)
            if match:
                await self._create_network_object(match.group(1), 'range', match.group(2))
                continue

            # set address NAME fqdn example.com
            match = re.match(r'^set address (\S+) fqdn (\S+)', line)
            if match:
                await self._create_network_object(match.group(1), 'fqdn', match.group(2))
                continue

    async def _parse_services(self, config_text: str):
        lines = config_text.splitlines()
        for line in lines:
            line = line.strip()
            # set service NAME protocol tcp port 80
            match = re.match(r'^set service (\S+) protocol (\S+) port (\S+)', line)
            if match:
                await self._create_service_object(match.group(1), match.group(2), match.group(3))
                continue

            # set service NAME protocol tcp destination-port 80
            match = re.match(r'^set service (\S+) protocol (\w+) destination-port ([\d\-]+)', line)
            if match:
                await self._create_service_object(match.group(1), match.group(2), match.group(3))
                continue

    async def parse_groups(self, config_text: str):
        await self._parse_address_groups(config_text)
        await self._parse_service_groups(config_text)

    async def _parse_address_groups(self, config_text: str):
        lines = config_text.splitlines()
        for line in lines:
            line = line.strip()
            # set address-group NAME static [ member1 member2 ]
            match = re.match(r'^set address-group (\S+) static \[(.+?)\]', line)
            if match:
                name = match.group(1)
                members = match.group(2).strip().split()
                await self._ensure_network_group(name)
                for member_name in members:
                    result = await self.db.execute(select(models.NetworkGroup).filter_by(
                        session_id=self.session_id, name=member_name
                    ))
                    grp = result.scalars().first()
                    if grp:
                        await self._add_member_to_net_group(name, member_name, is_group_ref=True)
                    else:
                        await self._add_member_to_net_group(name, member_name, is_group_ref=False)
                continue

            # set address-group NAME static member1
            match = re.match(r'^set address-group (\S+) static (\S+)', line)
            if match:
                name = match.group(1)
                member_name = match.group(2)
                await self._ensure_network_group(name)
                await self._add_member_to_net_group(name, member_name, is_group_ref=False)

    async def _parse_service_groups(self, config_text: str):
        lines = config_text.splitlines()
        for line in lines:
            line = line.strip()
            match = re.match(r'^set service-group (\S+) members \[(.+?)\]', line)
            if match:
                name = match.group(1)
                members = match.group(2).strip().split()
                await self._ensure_service_group(name)
                for member_name in members:
                    result = await self.db.execute(select(models.ServiceGroup).filter_by(
                        session_id=self.session_id, name=member_name
                    ))
                    grp = result.scalars().first()
                    if grp:
                        await self._add_member_to_srv_group(name, member_name, is_group_ref=True)
                    else:
                        await self._add_member_to_srv_group(name, member_name, is_group_ref=False)

    async def parse_policies(self, config_text: str):
        lines = config_text.splitlines()
        
        # Collect set-based rule lines
        rules = {}
        for line in lines:
            line = line.strip()
            # set rulebase security rules RULENAME ... 
            match = re.match(r'^set rulebase security rules (\S+) (\S+) (.+)', line)
            if match:
                rule_name = match.group(1)
                field = match.group(2)
                value = match.group(3)
                if rule_name not in rules:
                    rules[rule_name] = {}
                # Handle list fields: [ member1 member2 ]
                list_match = re.match(r'\[(.+)\]', value)
                if list_match:
                    rules[rule_name][field] = list_match.group(1).strip().split()
                else:
                    rules[rule_name][field] = value.strip()

        rule_order = 0
        for rule_name, props in rules.items():
            action_raw = props.get('action', 'deny')
            action = 'permit' if action_raw in ('allow', 'permit') else 'deny'

            src_zones = props.get('from', [])
            dst_zones = props.get('to', [])
            if isinstance(src_zones, str):
                src_zones = [src_zones]
            if isinstance(dst_zones, str):
                dst_zones = [dst_zones]

            src_addrs = props.get('source', [])
            dst_addrs = props.get('destination', [])
            services = props.get('service', [])
            if isinstance(src_addrs, str):
                src_addrs = [src_addrs]
            if isinstance(dst_addrs, str):
                dst_addrs = [dst_addrs]
            if isinstance(services, str):
                services = [services]

            src_refs = await self._resolve_refs(src_addrs, 'address')
            dst_refs = await self._resolve_refs(dst_addrs, 'address')
            svc_refs = await self._resolve_refs(services, 'service')

            # UTM
            profile_setting = props.get('profile-setting', '')
            av = 'virus' in str(props) or 'av-profile' in str(props)
            ips = 'vulnerability' in str(props) or 'ips' in str(props)
            ssl = 'ssl' in str(props).lower()

            self.db.add(models.SecurityPolicy(
                session_id=self.session_id,
                rule_order=rule_order,
                name=rule_name,
                action=action,
                src_zones=src_zones,
                dst_zones=dst_zones,
                src_addresses=src_refs,
                dst_addresses=dst_refs,
                services=svc_refs,
                av_enabled=av,
                ips_enabled=ips,
                ssl_inspection=ssl,
            ))
            rule_order += 1

        await self.db.commit()

    # --- Helpers ---
    async def _resolve_refs(self, names, ref_type):
        refs = []
        for name in names:
            if name.lower() == 'any':
                refs.append({"name": "any", "type": "any"})
                continue

            if ref_type == 'address':
                result = await self.db.execute(select(models.NetworkGroup).filter_by(
                    session_id=self.session_id, name=name
                ))
                grp = result.scalars().first()
                if grp:
                    refs.append({"name": name, "type": "group", "id": grp.id})
                    continue
                result = await self.db.execute(select(models.NetworkObject).filter_by(
                    session_id=self.session_id, name=name
                ))
                obj = result.scalars().first()
                if obj:
                    refs.append({"name": name, "type": "object", "id": obj.id})
                else:
                    refs.append({"name": name, "type": "unknown"})
            elif ref_type == 'service':
                result = await self.db.execute(select(models.ServiceGroup).filter_by(
                    session_id=self.session_id, name=name
                ))
                grp = result.scalars().first()
                if grp:
                    refs.append({"name": name, "type": "group", "id": grp.id})
                    continue
                result = await self.db.execute(select(models.ServiceObject).filter_by(
                    session_id=self.session_id, name=name
                ))
                obj = result.scalars().first()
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
        result = await self.db.execute(select(models.NetworkGroup).filter_by(session_id=self.session_id, name=group_name))
        group = result.scalars().first()
        if not group:
            return
        if is_group_ref:
            result = await self.db.execute(select(models.NetworkGroup).filter_by(session_id=self.session_id, name=member_name))
            sub = result.scalars().first()
            if sub:
                self.db.add(models.NetworkGroupMember(group_id=group.id, member_group_id=sub.id))
        else:
            result = await self.db.execute(select(models.NetworkObject).filter_by(session_id=self.session_id, name=member_name))
            obj = result.scalars().first()
            if obj:
                self.db.add(models.NetworkGroupMember(group_id=group.id, member_object_id=obj.id))
        await self.db.commit()

    async def _add_member_to_srv_group(self, group_name, member_name, is_group_ref=False):
        result = await self.db.execute(select(models.ServiceGroup).filter_by(session_id=self.session_id, name=group_name))
        group = result.scalars().first()
        if not group:
            return
        if is_group_ref:
            result = await self.db.execute(select(models.ServiceGroup).filter_by(session_id=self.session_id, name=member_name))
            sub = result.scalars().first()
            if sub:
                self.db.add(models.ServiceGroupMember(group_id=group.id, member_group_id=sub.id))
        else:
            result = await self.db.execute(select(models.ServiceObject).filter_by(session_id=self.session_id, name=member_name))
            obj = result.scalars().first()
            if obj:
                self.db.add(models.ServiceGroupMember(group_id=group.id, member_object_id=obj.id))
        await self.db.commit()
