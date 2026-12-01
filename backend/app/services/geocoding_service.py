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
            cache_key = f"{latitude:.4f},{longitude:.4f}"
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
                    "accept-language": "en",
                    "language": "en"  # Force English language results
                }
                
                response = await client.get(
                    f"{self.BASE_URL}/reverse",
                    params=params,
                    headers={"User-Agent": "VOXNexa/1.0"}
                )
                response.raise_for_status()
                data = response.json()
                
            # Parse response - extract English-only components
            address_data = data.get("address", {})
            
            # Build address from structured English components instead of raw display_name
            # which may contain Kannada or other languages
            address_parts = []
            
            # Add address components in order
            if address_data.get("house_number"):
                address_parts.append(str(address_data.get("house_number")))
            if address_data.get("road"):
                address_parts.append(address_data.get("road"))
            
            # City/Town/Village - only English version
            city = address_data.get("city") or address_data.get("town") or address_data.get("village") or ""
            if city:
                address_parts.append(city)
            
            # Suburb/District if available
            if address_data.get("suburb"):
                address_parts.append(address_data.get("suburb"))
            
            # State/Province - only English version
            state = address_data.get("state") or ""
            if state:
                address_parts.append(state)
            
            # Postal code
            postal_code = address_data.get("postcode") or ""
            if postal_code:
                address_parts.append(postal_code)
            
            # Country - only English version
            country = address_data.get("country") or ""
            if country:
                address_parts.append(country)
            
            # Build full address from English components only
            full_address = ", ".join(filter(None, address_parts)) if address_parts else ""
            
            result = {
                "address": full_address,
                "city": city,
                "state": state,
                "postal_code": postal_code,
                "country": country,
                "error": None
            }
            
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
