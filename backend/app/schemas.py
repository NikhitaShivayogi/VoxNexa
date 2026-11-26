from pydantic import BaseModel, Field


class Product(BaseModel):
    id: str
    name: str
    brand: str
    category: str
    price: int
    original_price: int
    rating: float
    reviews: int
    image: str
    description: str
    specs: list[str] = []
    stock: int = 20


class ProductCreate(BaseModel):
    name: str = Field(min_length=2, max_length=160)
    brand: str = Field(min_length=2, max_length=80)
    category: str = Field(min_length=2, max_length=80)
    price: int = Field(gt=0)
    original_price: int = Field(gt=0)
    image: str = Field(min_length=1)
    description: str = Field(min_length=10, max_length=3000)
    specs: list[str] = Field(default_factory=list)
    stock: int = Field(default=0, ge=0)


class ProductUpdate(ProductCreate):
    pass


class RegisterRequest(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    email: str
    password: str | None = Field(default=None, min_length=8)


class LoginRequest(BaseModel):
    email: str
    password: str | None = None  # Optional for passwordless login

class PasswordResetRequest(BaseModel):
    email: str

class PasswordResetConfirm(BaseModel):
    email: str
    reset_code: str = Field(min_length=6, max_length=6)
    password: str = Field(min_length=8)
class AdminSetupRequest(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    email: str
    password: str = Field(min_length=8)


class CartItemRequest(BaseModel):
    product_id: str
    quantity: int = Field(default=1, ge=1, le=20)


class AssistantRequest(BaseModel):
    message: str = Field(min_length=1, max_length=1000)
    conversation_id: str | None = None
    current_page: str | None = None


class ConfirmOrderRequest(BaseModel):
    address_id: str
    payment_method: str = "mock_card"
    confirmed: bool
