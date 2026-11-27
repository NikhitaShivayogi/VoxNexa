import { ArrowLeft, Filter, Heart, Plus, Search, ShoppingBag, Star, Grid3x3, List, ChevronDown } from 'lucide-react'
import { useState } from 'react'

export default function ProductsPage({ products, query, onQueryChange, activeCategory, onCategoryChange, onSelectProduct, onAddToCart, wishlist = [], onToggleWishlist, onNavigate }) {
  const categories = ['All', 'Electronics', 'Home & Kitchen', 'Personal Care', 'Education']
  const [viewMode, setViewMode] = useState('grid') // 'grid' or 'list'
  const [sortBy, setSortBy] = useState('featured') // 'featured', 'price-low', 'price-high', 'rating'
  const [showFilters, setShowFilters] = useState(false)

  // Sort products
  const sortedProducts = [...products].sort((a, b) => {
    switch (sortBy) {
      case 'price-low':
        return a.price - b.price
      case 'price-high':
        return b.price - a.price
      case 'rating':
        return (b.rating || 0) - (a.rating || 0)
      default:
        return 0
    }
  })

  return (
    <main className="products-page-flipkart">
      {/* Breadcrumb */}
      <div className="breadcrumb-bar">
        <div className="container">
          <button className="breadcrumb-link" onClick={() => onNavigate('home')}>
            Home
          </button>
          <span>/</span>
          <span className="breadcrumb-current">Products</span>
        </div>
      </div>

      <div className="products-page-container">
        {/* Sidebar Filters */}
        <aside className={`filters-sidebar ${showFilters ? 'show-mobile' : ''}`}>
          <div className="filters-header">
            <h3>Filters</h3>
            <button className="filters-close" onClick={() => setShowFilters(false)}>×</button>
          </div>
          
          {/* Category Filter */}
          <div className="filter-group">
            <h4>Category</h4>
            <div className="filter-options">
              {categories.map(category => (
                <label key={category} className="filter-checkbox">
                  <input 
                    type="radio" 
                    name="category" 
                    checked={activeCategory === category}
                    onChange={() => {
                      onCategoryChange(category)
                      setShowFilters(false)
                    }}
                  />
                  <span>{category}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Availability Filter */}
          <div className="filter-group">
            <h4>Availability</h4>
            <div className="filter-options">
              <label className="filter-checkbox">
                <input type="checkbox" />
                <span>In Stock</span>
              </label>
              <label className="filter-checkbox">
                <input type="checkbox" />
                <span>Out of Stock</span>
              </label>
            </div>
          </div>

          {/* Price Filter */}
          <div className="filter-group">
            <h4>Price Range</h4>
            <div className="price-inputs">
              <input type="number" placeholder="Min" className="price-input" />
              <span>to</span>
              <input type="number" placeholder="Max" className="price-input" />
            </div>
          </div>
        </aside>

        {/* Main Products Area */}
        <div className="products-main-area">
          {/* Search and Toolbar */}
          <div className="products-toolbar">
            <div className="search-bar-products">
              <Search size={18} />
              <input 
                value={query} 
                onChange={event => onQueryChange(event.target.value)} 
                onKeyDown={e => {
                  if(e.key === 'Enter') {
                    e.preventDefault()
                    // Trigger search by navigating to home with the query
                    onNavigate('home')
                  }
                }}
                placeholder="Search for products, brands and more" 
                aria-label="Search products" 
              />
              <button 
                className="search-submit-products"
                onClick={() => {
                  // Trigger search by navigating to home with the query
                  onNavigate('home')
                }}
                aria-label="Search"
              >
                <Search size={16}/>
              </button>
            </div>
            
            <div className="toolbar-actions">
              <button 
                className="filter-toggle-btn"
                onClick={() => setShowFilters(!showFilters)}
              >
                <Filter size={16} />
                Filters
              </button>
              
              <div className="sort-dropdown">
                <select 
                  value={sortBy} 
                  onChange={(e) => setSortBy(e.target.value)}
                  className="sort-select"
                >
                  <option value="featured">Featured</option>
                  <option value="price-low">Price: Low to High</option>
                  <option value="price-high">Price: High to Low</option>
                  <option value="rating">Highest Rated</option>
                </select>
              </div>
              
              <div className="view-mode-toggle">
                <button 
                  className={viewMode === 'grid' ? 'active' : ''}
                  onClick={() => setViewMode('grid')}
                  aria-label="Grid view"
                >
                  <Grid3x3 size={16} />
                </button>
                <button 
                  className={viewMode === 'list' ? 'active' : ''}
                  onClick={() => setViewMode('list')}
                  aria-label="List view"
                >
                  <List size={16} />
                </button>
              </div>
            </div>
          </div>

          {/* Products Count */}
          <div className="products-count">
            Showing {sortedProducts.length} products
            {activeCategory !== 'All' && ` in ${activeCategory}`}
          </div>

          {/* Products Grid/List */}
          {sortedProducts.length > 0 ? (
            <div className={`products-grid-flipkart ${viewMode}`}>
              {sortedProducts.map((product, index) => (
                <article className="product-card-flipkart" key={product.id}>
                  {/* Wishlist Button */}
                  <button 
                    className="wishlist-btn"
                    onClick={() => onToggleWishlist(product.id)}
                    aria-label={`${wishlist.includes(product.id) ? 'Remove from' : 'Add to'} wishlist`}
                  >
                    <Heart 
                      size={18} 
                      fill={wishlist.includes(product.id) ? '#e74c3c' : 'none'}
                      color={wishlist.includes(product.id) ? '#e74c3c' : '#878787'}
                    />
                  </button>

                  {/* Product Image */}
                  <div 
                    className="product-image-wrapper"
                    onClick={() => onSelectProduct(product, index + 1)}
                    role="button"
                    tabIndex={0}
                  >
                    <img src={product.image} alt={product.name} />
                    {product.stock === 0 && (
                      <div className="out-of-stock-badge">Out of Stock</div>
                    )}
                  </div>

                  {/* Product Info */}
                  <div className="product-info-flipkart">
                    <div className="product-brand">{product.brand}</div>
                    <h3 
                      className="product-name-flipkart"
                      onClick={() => onSelectProduct(product, index + 1)}
                    >
                      {product.name}
                    </h3>
                    
                    {/* Rating */}
                    {product.rating && (
                      <div className="product-rating-flipkart">
                        <Star size={12} fill="currentColor" />
                        <span>{product.rating}</span>
                      </div>
                    )}

                    {/* Price */}
                    <div className="product-price-flipkart">
                      <span className="current-price">₹{product.price?.toLocaleString('en-IN')}</span>
                      {product.original_price && product.original_price > product.price && (
                        <>
                          <span className="original-price">₹{product.original_price?.toLocaleString('en-IN')}</span>
                          <span className="discount">
                            {Math.round(((product.original_price - product.price) / product.original_price) * 100)}% off
                          </span>
                        </>
                      )}
                    </div>

                    {/* Stock Display */}
                    {product.stock !== undefined && (
                      <div className="product-stock-display">
                        {product.stock > 0 ? (
                          <span className="in-stock">✓ {product.stock} in stock</span>
                        ) : (
                          <span className="out-of-stock">✗ Out of stock</span>
                        )}
                      </div>
                    )}

                    {/* Add to Cart Button */}
                    <button 
                      className="add-to-cart-btn"
                      onClick={() => onAddToCart(product)}
                      disabled={product.stock === 0}
                    >
                      <ShoppingBag size={16} />
                      {product.stock === 0 ? 'Out of Stock' : 'Add to Cart'}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="empty-products-state">
              <ShoppingBag size={64} />
              <h2>No products found</h2>
              <p>Try adjusting your search or filters</p>
              <button 
                className="btn-primary"
                onClick={() => {
                  onQueryChange('')
                  onCategoryChange('All')
                }}
              >
                Clear Filters
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Filters Overlay */}
      {showFilters && (
        <div 
          className="filters-overlay"
          onClick={() => setShowFilters(false)}
        />
      )}
    </main>
  )
}