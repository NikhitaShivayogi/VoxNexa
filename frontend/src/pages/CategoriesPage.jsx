import { ArrowLeft, ArrowRight } from 'lucide-react'

export default function CategoriesPage({ categories, onSelect, onNavigate }) {
  return (
    <main className="categories-page-flipkart">
      {/* Breadcrumb */}
      <div className="breadcrumb-bar">
        <div className="container">
          <button className="breadcrumb-link" onClick={() => onNavigate('home')}>
            Home
          </button>
          <span>/</span>
          <span className="breadcrumb-current">Categories</span>
        </div>
      </div>

      {/* Page Header */}
      <div className="categories-page-header">
        <div className="container">
          <h1 className="categories-page-title">Shop by Category</h1>
          <p className="categories-page-subtitle">Browse our wide range of products across different categories</p>
        </div>
      </div>

      {/* Categories Grid */}
      <div className="container">
        <div className="categories-page-grid">
          {categories.map(([name, _, __, icon, description]) => (
            <button 
              key={name} 
              className="category-card-large"
              onClick={() => onSelect(name)}
            >
              <div className="category-card-icon">{icon}</div>
              <div className="category-card-content">
                <h3 className="category-card-name">{name}</h3>
                <p className="category-card-description">{description}</p>
              </div>
              <div className="category-card-arrow">
                <ArrowRight size={20} />
              </div>
            </button>
          ))}
        </div>
      </div>
    </main>
  )
}