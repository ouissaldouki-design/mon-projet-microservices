import { useState, useEffect } from 'react';
import axios from 'axios';
import './App.css';

const AUTH_URL = import.meta.env.VITE_AUTH_URL || 'http://localhost:3001';
const PRODUCT_URL = import.meta.env.VITE_PRODUCT_URL || 'http://localhost:3002';
const ORDER_URL = import.meta.env.VITE_ORDER_URL || 'http://localhost:3003';

function App() {
  const [token, setToken] = useState(localStorage.getItem('token') || '');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);

  let userId = null;
  if (token) {
    try {
      userId = JSON.parse(atob(token.split('.')[1])).userId;
    } catch (e) {}
  }

  useEffect(() => {
    fetchProducts();
    if (token) {
      fetchOrders();
    }
  }, [token]);

  const fetchProducts = async () => {
    try {
      const res = await axios.get(`${PRODUCT_URL}/products`);
      setProducts(res.data);
    } catch (err) {
      console.error('Error fetching products:', err);
    }
  };

  const fetchOrders = async () => {
    try {
      const res = await axios.get(`${ORDER_URL}/orders`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setOrders(res.data);
    } catch (err) {
      console.error('Error fetching orders:', err);
    }
  };

  const handleRegister = async () => {
    try {
      await axios.post(`${AUTH_URL}/register`, { username, password });
      alert('Registered successfully. You can now login.');
    } catch (err) {
      alert('Error registering');
    }
  };

  const handleLogin = async () => {
    try {
      const res = await axios.post(`${AUTH_URL}/login`, { username, password });
      setToken(res.data.token);
      localStorage.setItem('token', res.data.token);
    } catch (err) {
      alert('Error logging in');
    }
  };

  const handleLogout = () => {
    setToken('');
    localStorage.removeItem('token');
    setOrders([]);
  };

  const handleCreateProduct = async () => {
    if (!token) return alert('Please login first');
    const name = prompt('Product Name:');
    const price = prompt('Product Price:');
    if (!name || !price) return;
    try {
      await axios.post(`${PRODUCT_URL}/products`, 
        { name, price: Number(price), stock: 10 },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      fetchProducts();
    } catch (err) {
      alert('Error creating product');
    }
  };

  const handleEditProduct = async (product) => {
    if (!token) return alert('Please login first');
    const name = prompt('New Product Name:', product.name);
    const price = prompt('New Product Price:', product.price);
    if (!name || !price) return;
    try {
      await axios.put(`${PRODUCT_URL}/products/${product._id}`, 
        { name, price: Number(price) },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      fetchProducts();
    } catch (err) {
      alert('Error updating product (you might not be the owner)');
    }
  };

  const handleDeleteProduct = async (productId) => {
    if (!token) return alert('Please login first');
    if (!window.confirm('Are you sure you want to delete this product?')) return;
    try {
      await axios.delete(`${PRODUCT_URL}/products/${productId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      fetchProducts();
    } catch (err) {
      alert('Error deleting product (you might not be the owner)');
    }
  };

  const handleOrder = async (productId) => {
    if (!token) return alert('Please login first');
    try {
      // Decode token is now safely done above, but we can still use userId here
      await axios.post(`${ORDER_URL}/orders`, 
        { userId, productId, quantity: 1 },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      alert('Order placed successfully!');
      fetchOrders();
    } catch (err) {
      alert('Error placing order');
    }
  };

  return (
    <div className="App">
      <h1>Microservices E-Commerce</h1>
      
      {!token ? (
        <div className="auth-section">
          <h2>Authentication</h2>
          <input placeholder="Username" value={username} onChange={e => setUsername(e.target.value)} />
          <input type="password" placeholder="Password" value={password} onChange={e => setPassword(e.target.value)} />
          <button onClick={handleRegister}>Register</button>
          <button onClick={handleLogin}>Login</button>
        </div>
      ) : (
        <div className="auth-section">
          <p>Logged in! <button onClick={handleLogout}>Logout</button></p>
        </div>
      )}

      <div className="section">
        <h2>Products <button onClick={handleCreateProduct}>Add Product</button></h2>
        <div className="grid">
          {products.map(p => (
            <div key={p._id} className="card">
              <h3>{p.name}</h3>
              <p style={{ fontStyle: 'italic', fontSize: '0.9em', color: '#666', margin: '10px 0' }}>
                {p.description}
              </p>
              <p><strong>${p.price}</strong></p>
              <div style={{ display: 'flex', gap: '10px', marginTop: '15px' }}>
                <button onClick={() => handleOrder(p._id)} style={{ flex: 1, background: '#28a745' }}>Buy</button>
                {userId && p.ownerId === userId && (
                  <>
                    <button onClick={() => handleEditProduct(p)} style={{ flex: 1, background: '#e0a800', color: 'black' }}>Edit</button>
                    <button onClick={() => handleDeleteProduct(p._id)} style={{ flex: 1, background: '#c82333', color: 'white' }}>Delete</button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {token && (
        <div className="section">
          <h2>Your Orders</h2>
          <ul>
            {orders.map(o => (
              <li key={o._id}>Product ID: {o.productId} | Qty: {o.quantity} | Status: {o.status}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export default App;
