from abc import ABC, abstractmethod
from typing import List, Dict, Any, Optional
from sqlalchemy.ext.asyncio import AsyncSession
from app import models

class BaseParser(ABC):
    def __init__(self, session_id: str, db: AsyncSession):
        self.session_id = session_id
        self.db = db

    @abstractmethod
    async def parse(self, config_text: str):
        """
        Main entry point to parse the configuration text and save to DB.
        """
        pass
    
    @abstractmethod
    async def parse_objects(self, config_text: str):
        pass

    @abstractmethod
    async def parse_policies(self, config_text: str):
        pass
