// Coffee Shop Management System - Frontend JavaScript
console.log("☕ Coffee Shop System Initializing...");

// API configuration
const API_BASE = 'https://coffee-shop-management-system-bhva.onrender.com/api';

// Global state
let currentOrder = {
    items: [],
    customer_name: 'Walk-in Customer',
    table_number: ''
};

let currentEditingProduct = null;
let currentEditingInventory = null;

// Initialize the application when DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
    console.log("DOM Loaded - Initializing App...");
    initializeApp();
});

function initializeApp() {
    console.log("Setting up event listeners...");
    setupEventListeners();
    loadDashboard();
    showTab('dashboard');
    console.log("App initialized successfully! 🚀");
}

function setupEventListeners() {
    console.log("Setting up navigation...");
    
    // Navigation buttons
    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const tab = e.target.getAttribute('data-tab');
            console.log(`Switching to tab: ${tab}`);
            showTab(tab);
        });
    });

    // Modal close buttons
    document.querySelectorAll('.close').forEach(closeBtn => {
        closeBtn.addEventListener('click', closeModals);
    });

    // Category filters
    document.querySelectorAll('.category-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const category = e.target.getAttribute('data-category');
            filterProductsByCategory(category);
        });
    });

    // Form submissions
    document.getElementById('product-form').addEventListener('submit', handleProductSubmit);
    document.getElementById('inventory-form').addEventListener('submit', handleInventorySubmit);
    
    // Button click events
    document.getElementById('place-order').addEventListener('click', placeOrder);
    document.getElementById('add-product-btn').addEventListener('click', () => openProductModal());
    document.getElementById('refresh-orders').addEventListener('click', loadOrders);
    document.getElementById('refresh-inventory').addEventListener('click', loadInventory);
    document.getElementById('refresh-products').addEventListener('click', loadProductsManagement);

    // Customer name and table number updates
    document.getElementById('customer-name').addEventListener('input', updateOrderInfo);
    document.getElementById('table-number').addEventListener('input', updateOrderInfo);

    console.log("All event listeners set up!");
}

// Tab management
function showTab(tabName) {
    console.log(`Showing tab: ${tabName}`);
    
    // Hide all tabs
    document.querySelectorAll('.tab-content').forEach(tab => {
        tab.classList.remove('active');
    });

    // Remove active class from all nav buttons
    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.classList.remove('active');
    });

    // Show selected tab and activate nav button
    document.getElementById(tabName).classList.add('active');
    document.querySelector(`[data-tab="${tabName}"]`).classList.add('active');

    // Load data for the selected tab
    switch(tabName) {
        case 'dashboard':
            loadDashboard();
            break;
        case 'pos':
            loadProducts();
            break;
        case 'orders':
            loadOrders();
            break;
        case 'inventory':
            loadInventory();
            break;
        case 'products':
            loadProductsManagement();
            break;
    }
}

// API functions
async function apiCall(endpoint, options = {}) {
    const url = `${API_BASE}${endpoint}`;
    console.log(`API Call: ${options.method || 'GET'} ${url}`);
    
    try {
        const response = await fetch(url, {
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            },
            ...options
        });

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

        const data = await response.json();
        console.log(`API Response from ${endpoint}:`, data);
        return data;
    } catch (error) {
        console.error('API call failed:', error);
        showError(`Failed to connect to server: ${error.message}. Make sure the backend is running on http://localhost:5000`);
        throw error;
    }
}

// Dashboard functions
async function loadDashboard() {
    console.log("Loading dashboard...");
    try {
        const stats = await apiCall('/dashboard/stats');
        
        document.getElementById('today-revenue').textContent = `$${stats.today_revenue.toFixed(2)}`;
        document.getElementById('total-orders').textContent = stats.total_orders;
        document.getElementById('pending-orders').textContent = stats.pending_orders;
        document.getElementById('total-products').textContent = stats.total_products;
        
        console.log("Dashboard loaded successfully!");
    } catch (error) {
        console.error("Failed to load dashboard:", error);
    }
}

// POS functions
async function loadProducts() {
    console.log("Loading products for POS...");
    const productsList = document.getElementById('products-list');
    productsList.innerHTML = '<div class="loading">Loading products...</div>';
    
    try {
        const products = await apiCall('/products');
        
        if (products.length === 0) {
            productsList.innerHTML = '<div class="error">No products found. Please add products first.</div>';
            return;
        }

        productsList.innerHTML = products.map(product => `
            <div class="product-card" onclick="addToOrder(${product.id}, '${product.name.replace(/'/g, "\\'")}', ${product.price}, ${product.stock})">
                <h4>${product.name}</h4>
                <div class="category">${product.category}</div>
                <div class="price">$${product.price.toFixed(2)}</div>
                <div class="stock">Stock: ${product.stock}</div>
            </div>
        `).join('');
        
        console.log(`Loaded ${products.length} products`);
    } catch (error) {
        productsList.innerHTML = '<div class="error">Failed to load products. Check if backend is running.</div>';
    }
}

function filterProductsByCategory(category) {
    console.log(`Filtering products by category: ${category}`);
    
    // Update active category button
    document.querySelectorAll('.category-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    document.querySelector(`[data-category="${category}"]`).classList.add('active');
    
    const productCards = document.querySelectorAll('.product-card');
    
    productCards.forEach(card => {
        if (category === 'all') {
            card.style.display = 'block';
        } else {
            const productCategory = card.querySelector('.category').textContent;
            card.style.display = productCategory === category ? 'block' : 'none';
        }
    });
}

function addToOrder(productId, productName, price, stock) {
    console.log(`Adding to order: ${productName} (ID: ${productId})`);
    
    if (stock <= 0) {
        showError(`Sorry, ${productName} is out of stock!`);
        return;
    }

    const existingItem = currentOrder.items.find(item => item.product_id === productId);
    
    if (existingItem) {
        if (existingItem.quantity >= stock) {
            showError(`Cannot add more ${productName}. Only ${stock} left in stock.`);
            return;
        }
        existingItem.quantity += 1;
    } else {
        currentOrder.items.push({
            product_id: productId,
            product_name: productName,
            price: price,
            quantity: 1
        });
    }
    
    updateOrderDisplay();
    showSuccess(`Added ${productName} to order!`);
}

function updateOrderInfo() {
    currentOrder.customer_name = document.getElementById('customer-name').value;
    currentOrder.table_number = document.getElementById('table-number').value;
}

function updateOrderDisplay() {
    const orderItems = document.getElementById('order-items');
    const totalAmount = document.getElementById('order-total-amount');
    
    if (currentOrder.items.length === 0) {
        orderItems.innerHTML = '<div class="empty-order">No items added yet</div>';
        totalAmount.textContent = '0.00';
        return;
    }
    
    let total = 0;
    orderItems.innerHTML = currentOrder.items.map(item => {
        const itemTotal = item.price * item.quantity;
        total += itemTotal;
        
        return `
            <div class="order-item">
                <div>
                    <strong>${item.product_name}</strong><br>
                    <small>$${item.price.toFixed(2)} × ${item.quantity}</small>
                </div>
                <div>
                    <strong>$${itemTotal.toFixed(2)}</strong><br>
                    <button class="btn-danger" onclick="removeFromOrder(${item.product_id})">
                        <i class="fas fa-trash"></i> Remove
                    </button>
                </div>
            </div>
        `;
    }).join('');
    
    totalAmount.textContent = total.toFixed(2);
}

function removeFromOrder(productId) {
    const itemIndex = currentOrder.items.findIndex(item => item.product_id === productId);
    if (itemIndex !== -1) {
        const itemName = currentOrder.items[itemIndex].product_name;
        currentOrder.items.splice(itemIndex, 1);
        updateOrderDisplay();
        showSuccess(`Removed ${itemName} from order.`);
    }
}

async function placeOrder() {
    console.log("Placing order...");
    
    if (currentOrder.items.length === 0) {
        showError('Please add at least one item to the order.');
        return;
    }

    if (!currentOrder.customer_name.trim()) {
        showError('Please enter a customer name.');
        return;
    }

    try {
        const orderData = {
            customer_name: currentOrder.customer_name,
            table_number: currentOrder.table_number || null,
            items: currentOrder.items.map(item => ({
                product_id: item.product_id,
                quantity: item.quantity
            }))
        };

        console.log("Sending order data:", orderData);
        const result = await apiCall('/orders', {
            method: 'POST',
            body: JSON.stringify(orderData)
        });

        // Reset order
        currentOrder.items = [];
        document.getElementById('customer-name').value = 'Walk-in Customer';
        document.getElementById('table-number').value = '';
        updateOrderDisplay();
        
        showSuccess(`Order #${result.order_id} placed successfully! Total: $${result.total_amount.toFixed(2)}`);
        loadDashboard(); // Refresh stats
        
    } catch (error) {
        console.error("Failed to place order:", error);
        showError('Failed to place order. Please try again.');
    }
}

// Orders management
async function loadOrders() {
    console.log("Loading orders...");
    const ordersList = document.getElementById('orders-list');
    ordersList.innerHTML = '<div class="loading">Loading orders...</div>';
    
    try {
        const orders = await apiCall('/orders');
        
        if (orders.length === 0) {
            ordersList.innerHTML = '<div class="error">No orders found.</div>';
            return;
        }

        ordersList.innerHTML = orders.map(order => `
            <div class="order-card">
                <div class="order-header">
                    <h4>Order #${order.id} - ${order.customer_name}</h4>
                    <span class="order-status status-${order.status}">${order.status.toUpperCase()}</span>
                </div>
                <p><strong>Table:</strong> ${order.table_number || 'N/A'}</p>
                <p><strong>Total:</strong> $${order.total_amount.toFixed(2)}</p>
                <p><strong>Date:</strong> ${new Date(order.created_at).toLocaleString()}</p>
                <div class="order-items" style="margin-top: 15px;">
                    <strong>Items:</strong>
                    ${order.items.map(item => `
                        <div style="display: flex; justify-content: space-between; margin: 5px 0;">
                            <span>${item.product_name} × ${item.quantity}</span>
                            <span>$${item.price.toFixed(2)}</span>
                        </div>
                    `).join('')}
                </div>
                ${order.status === 'pending' ? `
                    <button class="btn-primary" onclick="completeOrder(${order.id})" style="margin-top: 15px;">
                        <i class="fas fa-check"></i> Complete Order
                    </button>
                ` : ''}
            </div>
        `).join('');
        
        console.log(`Loaded ${orders.length} orders`);
    } catch (error) {
        ordersList.innerHTML = '<div class="error">Failed to load orders.</div>';
    }
}

async function completeOrder(orderId) {
    console.log(`Completing order #${orderId}`);
    
    try {
        await apiCall(`/orders/${orderId}/complete`, {
            method: 'POST'
        });
        
        showSuccess(`Order #${orderId} completed successfully!`);
        loadOrders();
        loadDashboard();
    } catch (error) {
        showError('Failed to complete order.');
    }
}

// Inventory management
async function loadInventory() {
    console.log("Loading inventory...");
    const inventoryList = document.getElementById('inventory-list');
    inventoryList.innerHTML = '<div class="loading">Loading inventory...</div>';
    
    try {
        const inventory = await apiCall('/inventory');
        
        if (inventory.length === 0) {
            inventoryList.innerHTML = '<div class="error">No inventory items found.</div>';
            return;
        }

        inventoryList.innerHTML = inventory.map(item => `
            <div class="inventory-item">
                <h4>${item.name} <small>(${item.category})</small></h4>
                <p><strong>Stock:</strong> ${item.stock} units</p>
                <p><strong>Price:</strong> $${item.price.toFixed(2)} | <strong>Cost:</strong> $${item.cost.toFixed(2)}</p>
                <button class="btn-secondary" onclick="openInventoryModal(${item.id}, '${item.name.replace(/'/g, "\\'")}')">
                    <i class="fas fa-edit"></i> Update Stock
                </button>
            </div>
        `).join('');
        
        console.log(`Loaded ${inventory.length} inventory items`);
    } catch (error) {
        inventoryList.innerHTML = '<div class="error">Failed to load inventory.</div>';
    }
}

// Product management
async function loadProductsManagement() {
    console.log("Loading products for management...");
    const productsManagement = document.getElementById('products-management');
    productsManagement.innerHTML = '<div class="loading">Loading products...</div>';
    
    try {
        const products = await apiCall('/products');
        
        if (products.length === 0) {
            productsManagement.innerHTML = '<div class="error">No products found. Add your first product!</div>';
            return;
        }

        productsManagement.innerHTML = products.map(product => `
            <div class="product-item">
                <h4>${product.name} <small>(${product.category})</small></h4>
                <p>
                    <strong>Price:</strong> $${product.price.toFixed(2)} | 
                    <strong>Cost:</strong> $${product.cost.toFixed(2)} | 
                    <strong>Stock:</strong> ${product.stock} units
                </p>
                <p><strong>Profit Margin:</strong> $${(product.price - product.cost).toFixed(2)} (${((product.price - product.cost) / product.cost * 100).toFixed(1)}%)</p>
                <button class="btn-secondary" onclick="openProductModal(${product.id})">
                    <i class="fas fa-edit"></i> Edit Product
                </button>
            </div>
        `).join('');
        
        console.log(`Loaded ${products.length} products for management`);
    } catch (error) {
        productsManagement.innerHTML = '<div class="error">Failed to load products.</div>';
    }
}

// Modal functions
function openProductModal(productId = null) {
    console.log(`Opening product modal for product ID: ${productId}`);
    currentEditingProduct = productId;
    const modal = document.getElementById('product-modal');
    const form = document.getElementById('product-form');
    
    if (productId) {
        // Edit mode - in a real app, you'd fetch the product data
        document.querySelector('#product-modal h3').textContent = 'Edit Product';
        form.reset();
    } else {
        // Add mode
        document.querySelector('#product-modal h3').textContent = 'Add New Product';
        form.reset();
    }
    
    modal.style.display = 'block';
}

function openInventoryModal(productId, productName) {
    console.log(`Opening inventory modal for: ${productName} (ID: ${productId})`);
    currentEditingInventory = productId;
    document.querySelector('#inventory-modal h3').textContent = `Update Stock: ${productName}`;
    document.getElementById('inventory-modal').style.display = 'block';
}

function closeModals() {
    console.log("Closing all modals");
    document.getElementById('product-modal').style.display = 'none';
    document.getElementById('inventory-modal').style.display = 'none';
    currentEditingProduct = null;
    currentEditingInventory = null;
}

// Form handlers
async function handleProductSubmit(e) {
    e.preventDefault();
    console.log("Handling product form submission...");
    
    const formData = {
        name: document.getElementById('product-name').value,
        category: document.getElementById('product-category').value,
        price: parseFloat(document.getElementById('product-price').value),
        cost: parseFloat(document.getElementById('product-cost').value),
        stock: parseInt(document.getElementById('product-stock').value)
    };

    try {
        await apiCall('/products', {
            method: 'POST',
            body: JSON.stringify(formData)
        });

        showSuccess('Product saved successfully!');
        closeModals();
        loadProductsManagement();
        loadProducts(); // Refresh POS products
        loadDashboard();
    } catch (error) {
        showError('Failed to save product. Please try again.');
    }
}

async function handleInventorySubmit(e) {
    e.preventDefault();
    console.log("Handling inventory form submission...");
    
    const formData = {
        action: document.getElementById('adjust-action').value,
        quantity: parseInt(document.getElementById('adjust-quantity').value),
        reason: document.getElementById('adjust-reason').value || 'Manual adjustment'
    };

    try {
        const result = await apiCall(`/inventory/${currentEditingInventory}/update`, {
            method: 'POST',
            body: JSON.stringify(formData)
        });

        showSuccess(`Inventory updated successfully! New stock: ${result.new_stock}`);
        closeModals();
        loadInventory();
        loadProducts(); // Refresh POS products
    } catch (error) {
        showError('Failed to update inventory.');
    }
}

// Utility functions
function showError(message) {
    console.error("Error:", message);
    alert(`❌ Error: ${message}`);
}

function showSuccess(message) {
    console.log("Success:", message);
    alert(`✅ Success: ${message}`);
}

// Close modal when clicking outside
window.onclick = function(event) {
    const modals = document.querySelectorAll('.modal');
    modals.forEach(modal => {
        if (event.target === modal) {
            closeModals();
        }
    });
}

// Export functions to global scope for HTML onclick attributes
window.addToOrder = addToOrder;
window.removeFromOrder = removeFromOrder;
window.completeOrder = completeOrder;
window.openProductModal = openProductModal;
window.openInventoryModal = openInventoryModal;
window.filterProductsByCategory = filterProductsByCategory;

console.log("JavaScript loaded successfully! Coffee Shop System Ready! ☕");
