from sqlalchemy import String, Integer, Text, Boolean, JSON, ForeignKey, DateTime
from sqlalchemy.orm import Mapped, mapped_column, relationship
from .database import Base
from datetime import datetime
import uuid

def generate_uuid():
    return str(uuid.uuid4())

class Device(Base):
    __tablename__ = "devices"
    id: Mapped[str] = mapped_column(String, primary_key=True, default=generate_uuid)
    name: Mapped[str] = mapped_column(String, index=True)
    vendor: Mapped[str] = mapped_column(String)
    ip_address: Mapped[str | None] = mapped_column(String, nullable=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[str] = mapped_column(String, default="Active") # Active, Inactive, Warning
    last_activity: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

class Session(Base):
    __tablename__ = "sessions"
    id: Mapped[str] = mapped_column(String, primary_key=True, default=generate_uuid)
    source_vendor: Mapped[str | None] = mapped_column(String)
    source_config: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    device_id: Mapped[str | None] = mapped_column(String, index=True)
    filename: Mapped[str | None] = mapped_column(String)
    generated_config: Mapped[str | None] = mapped_column(Text)
    security_profile_settings: Mapped[dict | None] = mapped_column(JSON)
    status: Mapped[str] = mapped_column(String, default="uploaded")  # uploaded, parsed, converted
    target_vendor: Mapped[str | None] = mapped_column(String, nullable=True)
    converted_objects: Mapped[dict | None] = mapped_column(JSON, nullable=True)

class NetworkObject(Base):
    __tablename__ = "network_objects"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    session_id: Mapped[str] = mapped_column(String, ForeignKey("sessions.id"))
    name: Mapped[str] = mapped_column(String, index=True)
    type: Mapped[str | None] = mapped_column(String) # host, network, range, fqdn
    value: Mapped[str | None] = mapped_column(String)
    nat_ip: Mapped[str | None] = mapped_column(String, nullable=True)
    description: Mapped[str | None] = mapped_column(String, nullable=True)

class ServiceObject(Base):
    __tablename__ = "service_objects"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    session_id: Mapped[str] = mapped_column(String, ForeignKey("sessions.id"))
    name: Mapped[str] = mapped_column(String, index=True)
    protocol: Mapped[str | None] = mapped_column(String) # tcp, udp, icmp
    port: Mapped[str | None] = mapped_column(String) # 80, 80-443

class NetworkGroup(Base):
    __tablename__ = "network_groups"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    session_id: Mapped[str] = mapped_column(String, ForeignKey("sessions.id"))
    name: Mapped[str] = mapped_column(String, index=True)

class ServiceGroup(Base):
    __tablename__ = "service_groups"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    session_id: Mapped[str] = mapped_column(String, ForeignKey("sessions.id"))
    name: Mapped[str] = mapped_column(String, index=True)

class NetworkGroupMember(Base):
    __tablename__ = "network_group_members"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    group_id: Mapped[int] = mapped_column(Integer, ForeignKey("network_groups.id"), index=True)
    member_object_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("network_objects.id"), nullable=True)
    member_group_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("network_groups.id"), nullable=True)

class ServiceGroupMember(Base):
    __tablename__ = "service_group_members"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    group_id: Mapped[int] = mapped_column(Integer, ForeignKey("service_groups.id"), index=True)
    member_object_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("service_objects.id"), nullable=True)
    member_group_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("service_groups.id"), nullable=True)

class SecurityPolicy(Base):
    __tablename__ = "security_policies"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    session_id: Mapped[str] = mapped_column(String, ForeignKey("sessions.id"))
    rule_order: Mapped[int | None] = mapped_column(Integer)
    name: Mapped[str | None] = mapped_column(String, nullable=True)
    src_zones: Mapped[list | None] = mapped_column(JSON, nullable=True) # List of zone names
    dst_zones: Mapped[list | None] = mapped_column(JSON, nullable=True)
    
    # Storing references as JSON: [{"type": "group|object", "id": 123, "name": "foo"}]
    # This avoids complex polymorphic association logic for this prototype phase
    src_addresses: Mapped[list | None] = mapped_column(JSON, nullable=True) 
    dst_addresses: Mapped[list | None] = mapped_column(JSON, nullable=True)
    services: Mapped[list | None] = mapped_column(JSON, nullable=True)
    
    action: Mapped[str | None] = mapped_column(String) # permit, deny
    
    # UTM Profiles
    av_enabled: Mapped[bool] = mapped_column(Boolean, default=False)
    ips_enabled: Mapped[bool] = mapped_column(Boolean, default=False)
    url_filter_profile: Mapped[str | None] = mapped_column(String, nullable=True)
    ssl_inspection: Mapped[bool] = mapped_column(Boolean, default=False)

class ConvertedSecurityPolicy(Base):
    __tablename__ = "converted_security_policies"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    session_id: Mapped[str] = mapped_column(String, ForeignKey("sessions.id"), index=True)
    rule_order: Mapped[int | None] = mapped_column(Integer)
    name: Mapped[str | None] = mapped_column(String, nullable=True)
    src_zones: Mapped[list | None] = mapped_column(JSON, nullable=True)
    dst_zones: Mapped[list | None] = mapped_column(JSON, nullable=True)
    
    # Flattened/Resolved objects as JSON
    src_addresses: Mapped[list | None] = mapped_column(JSON, nullable=True) 
    dst_addresses: Mapped[list | None] = mapped_column(JSON, nullable=True)
    services: Mapped[list | None] = mapped_column(JSON, nullable=True)
    
    action: Mapped[str | None] = mapped_column(String)
    
    # UTM Profiles
    av_enabled: Mapped[bool] = mapped_column(Boolean, default=False)
    ips_enabled: Mapped[bool] = mapped_column(Boolean, default=False)
    url_filter_profile: Mapped[str | None] = mapped_column(String, nullable=True)
    ssl_inspection: Mapped[bool] = mapped_column(Boolean, default=False)
