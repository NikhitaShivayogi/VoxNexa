"""
Reverse geocoding service using OpenStreetMap Nominatim API.
Converts GPS coordinates (latitude, longitude) to readable addresses.
"""

import httpx
import logging
from datetime import datetime, timedelta, timezone

logger = logging.getLogger(__name__)

class GeocodingService:
    """
    Service for reverse geocoding using Nominatim (OpenStreetMap).
    Uses free, public API - no authentication required.
    """
    
    BASE_URL = "https://nominatim.openstreetmap.org"
    TIMEOUT = 10  # seconds
    
    def __init__(self):
        self._cache = {}  # Simple in-memory cache for coordinates
        self._cache_ttl = 3600  # 1 hour

    @staticmethod
    def _english_component(value) -> str:
        """Keep address components that use English/Latin text."""
        if value is None:
            return ""

        text = str(value).strip()
        if not text:
            return ""

        # Nominatim can still return a local-script value even when an English
        # locale was requested. Kannada is the relevant local-script block here.
        if any("\u0c80" <= char <= "\u0cff" for char in text):
            return ""

        return text

    def _build_address(self, address_data: dict) -> dict:
        address_parts = []

        house_number = self._english_component(address_data.get("house_number"))
        road = self._english_component(address_data.get("road"))
        city = self._english_component(
            address_data.get("city")
            or address_data.get("town")
            or address_data.get("village")
        )
        suburb = self._english_component(address_data.get("suburb"))
        state = self._english_component(address_data.get("state"))
        postal_code = self._english_component(address_data.get("postcode"))
        country = self._english_component(address_data.get("country"))

        for value in (house_number, road, city, suburb, state, postal_code, country):
            if value:
                address_parts.append(value)

        return {
            "address": ", ".join(address_parts),
            "city": city,
            "state": state,
            "postal_code": postal_code,
            "country": country,
            "error": None
        }
    
    async def reverse_geocode(self, latitude: float, longitude: float) -> dict:
        """
        Convert GPS coordinates to readable address.
        
        Args:
            latitude: GPS latitude
            longitude: GPS longitude
            
        Returns:
            {
                "address": "readable address string",
                "city": "city name",
                "state": "state/province",
                "postal_code": "postal code",
                "country": "country name",
                "error": None or error message
            }
        """
        try:
            # Check cache first
            cache_key = f"en-v2:{latitude:.4f},{longitude:.4f}"
            if cache_key in self._cache:
                cached, timestamp = self._cache[cache_key]
                if datetime.now(timezone.utc) - timestamp < timedelta(seconds=self._cache_ttl):
                    logger.info(f"Using cached address for {cache_key}")
                    return cached
            
            # Call Nominatim API
            async with httpx.AsyncClient(timeout=self.TIMEOUT) as client:
                params = {
                    "lat": latitude,
                    "lon": longitude,
                    "format": "json",
                    "zoom": 18,  # Detail level
                    "addressdetails": 1,
                    "accept-language": "en"
                }
                
                response = await client.get(
                    f"{self.BASE_URL}/reverse",
                    params=params,
                    headers={
                        "User-Agent": "VOXNexa/1.0",
                        "Accept-Language": "en"
                    }
                )
                response.raise_for_status()
                data = response.json()
                
            # Build only from structured components. Never use display_name,
            # because it can contain the device or region's local script.
            result = self._build_address(data.get("address", {}))
            
            # Cache the result
            self._cache[cache_key] = (result, datetime.now(timezone.utc))
            
            logger.info(f"Successfully geocoded {latitude}, {longitude}")
            return result
            
        except httpx.TimeoutException:
            msg = "Reverse geocoding request timed out"
            logger.warning(msg)
            return {"address": "", "error": msg}
        except httpx.HTTPError as e:
            msg = f"API error: {str(e)}"
            logger.error(msg)
            return {"address": "", "error": msg}
        except Exception as e:
            msg = f"Unexpected error during reverse geocoding: {str(e)}"
            logger.error(msg)
            return {"address": "", "error": msg}

# Singleton instance
_geocoding_service = None

def get_geocoding_service() -> GeocodingService:
    """Get or create the geocoding service singleton."""
    global _geocoding_service
    if _geocoding_service is None:
        _geocoding_service = GeocodingService()
    return _geocoding_service
