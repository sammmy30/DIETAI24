from datetime import datetime, timezone
from sqlalchemy import Column, DateTime, Integer, String, Text
from database import Base


class MealRecord(Base):
    __tablename__ = "meals"

    id = Column(String(64), primary_key=True, index=True)
    meal_name = Column(String(200), nullable=False)
    meal_category = Column(String(40), nullable=False, default="Lunch")
    image_url = Column(Text, nullable=False, default="")
    scanned_at = Column(DateTime, nullable=False, default=lambda: datetime.now(timezone.utc))
    mode = Column(String(32), nullable=False, default="demo-preset")
    items_json = Column(Text, nullable=False)
    totals_json = Column(Text, nullable=False)
    assessment_json = Column(Text, nullable=False)


class UserProfileRecord(Base):
    __tablename__ = "profiles"

    id = Column(String(32), primary_key=True, default="default")
    name = Column(String(80), nullable=False, default="")
    age = Column(Integer, nullable=True)
    diet_preference = Column(String(20), nullable=False, default="both")
    daily_calorie_goal = Column(Integer, nullable=False, default=2000)
