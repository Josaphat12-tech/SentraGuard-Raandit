from fastapi import APIRouter

from app.config import get_settings
from app.schemas.common import BrandInfo

router = APIRouter(tags=["health"])
settings = get_settings()


@router.get("/health")
async def health() -> dict[str, str]:
    return {"status": "healthy", "service": "sentraguard-api"}


@router.get("/ready")
async def ready() -> dict[str, str]:
    return {"status": "ready", "service": "sentraguard-api"}


@router.get("/brand", response_model=BrandInfo)
async def brand_info() -> BrandInfo:
    return BrandInfo(
        name=settings.brand_name,
        company=settings.brand_company,
        location=settings.brand_location,
        developer_name=settings.developer_name,
        developer_reg_no=settings.developer_reg_no,
    )
