
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");

const app = express();

app.use(express.json());
app.use(cors());

// DATABASE CONNECTION
mongoose.connect("mongodb://127.0.0.1:27017/ecommerce")
.then(() => console.log("MongoDB Connected"))
.catch(err => console.log(err.message));

// ===============================
// PRODUCT MODEL
// ===============================

const productSchema = new mongoose.Schema({
    productName: {
        type: String,
        required: true,
        trim: true
    },
    category: {
        type: String,
        required: true,
        trim: true
    },
    price: {
        type: Number,
        required: true,
        min: 0.01
    },
    stock: {
        type: Number,
        required: true,
        min: 0
    },
    description: String,
    createdAt: {
        type: Date,
        default: Date.now
    }
});

const Product = mongoose.model("Product", productSchema);

// ===============================
// CART MODEL
// ===============================

const cartSchema = new mongoose.Schema({
    customerId: {
        type: String,
        required: true,
        unique: true
    },
    items: [{
        productId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Product"
        },
        quantity: {
            type: Number,
            required: true,
            min: 1
        }
    }]
});

const Cart = mongoose.model("Cart", cartSchema);

// ===============================
// ORDER MODEL
// ===============================

const orderSchema = new mongoose.Schema({
    customerId: String,
    items: [{
        productId: mongoose.Schema.Types.ObjectId,
        productName: String,
        quantity: Number,
        price: Number
    }],
    totalAmount: Number,
    status: {
        type: String,
        default: "Placed"
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

const Order = mongoose.model("Order", orderSchema);

// ===============================
// MODULE 1: PRODUCT MANAGEMENT
// ===============================

// ADD PRODUCT
app.post("/api/products", async (req, res) => {
    try {
        const product = await Product.create(req.body);

        res.status(201).json({
            message: "Product added successfully",
            product
        });
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
});

// GET ALL PRODUCTS
app.get("/api/products", async (req, res) => {
    try {
        const products = await Product.find();

        res.status(200).json(products);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// GET PRODUCT BY ID
app.get("/api/products/:id", async (req, res) => {
    try {
        const product = await Product.findById(req.params.id);

        if (!product) {
            return res.status(404).json({
                message: "Product not found"
            });
        }

        res.status(200).json(product);
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
});

// UPDATE PRODUCT
app.put("/api/products/:id", async (req, res) => {
    try {
        const product = await Product.findByIdAndUpdate(
            req.params.id,
            req.body,
            { new: true, runValidators: true }
        );

        if (!product) {
            return res.status(404).json({
                message: "Product not found"
            });
        }

        res.status(200).json({
            message: "Product updated",
            product
        });
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
});

// DELETE PRODUCT
app.delete("/api/products/:id", async (req, res) => {
    try {
        const product = await Product.findByIdAndDelete(req.params.id);

        if (!product) {
            return res.status(404).json({
                message: "Product not found"
            });
        }

        res.status(200).json({
            message: "Product deleted successfully"
        });
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
});

// ===============================
// MODULE 2: SHOPPING CART
// ===============================

// ADD TO CART
app.post("/api/cart/add", async (req, res) => {
    try {
        const { customerId, productId, quantity } = req.body;

        if (!customerId || !productId ||
            !Number.isInteger(quantity) || quantity < 1) {
            return res.status(400).json({
                message: "Valid customerId, productId and quantity required"
            });
        }

        const product = await Product.findById(productId);

        if (!product) {
            return res.status(404).json({
                message: "Product not found"
            });
        }

        let cart = await Cart.findOne({ customerId });

        const existingItem = cart
            ? cart.items.find(item =>
                item.productId.toString() === productId)
            : null;

        const newQuantity = existingItem
            ? existingItem.quantity + quantity
            : quantity;

        if (newQuantity > product.stock) {
            return res.status(400).json({
                message: "Insufficient stock"
            });
        }

        if (!cart) {
            cart = new Cart({
                customerId,
                items: [{ productId, quantity }]
            });
        } else if (existingItem) {
            existingItem.quantity = newQuantity;
        } else {
            cart.items.push({ productId, quantity });
        }

        await cart.save();

        res.status(200).json({
            message: "Product added to cart",
            cart
        });
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
});

// VIEW CART
app.get("/api/cart/:customerId", async (req, res) => {
    try {
        const cart = await Cart.findOne({
            customerId: req.params.customerId
        }).populate("items.productId");

        if (!cart) {
            return res.status(404).json({
                message: "Cart not found"
            });
        }

        res.status(200).json(cart);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// UPDATE CART QUANTITY
app.put("/api/cart/:customerId/:productId", async (req, res) => {
    try {
        const { quantity } = req.body;

        if (!Number.isInteger(quantity) || quantity < 1) {
            return res.status(400).json({
                message: "Quantity must be a positive integer"
            });
        }

        const cart = await Cart.findOne({
            customerId: req.params.customerId
        });

        if (!cart) {
            return res.status(404).json({
                message: "Cart not found"
            });
        }

        const item = cart.items.find(i =>
            i.productId.toString() === req.params.productId
        );

        if (!item) {
            return res.status(404).json({
                message: "Cart item not found"
            });
        }

        const product = await Product.findById(req.params.productId);

        if (!product || quantity > product.stock) {
            return res.status(400).json({
                message: "Insufficient stock"
            });
        }

        item.quantity = quantity;
        await cart.save();

        res.status(200).json({
            message: "Cart updated",
            cart
        });
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
});

// REMOVE ITEM FROM CART
app.delete("/api/cart/:customerId/:productId", async (req, res) => {
    try {
        const cart = await Cart.findOne({
            customerId: req.params.customerId
        });

        if (!cart) {
            return res.status(404).json({
                message: "Cart not found"
            });
        }

        const oldLength = cart.items.length;

        cart.items = cart.items.filter(item =>
            item.productId.toString() !== req.params.productId
        );

        if (oldLength === cart.items.length) {
            return res.status(404).json({
                message: "Cart item not found"
            });
        }

        await cart.save();

        res.status(200).json({
            message: "Item removed from cart",
            cart
        });
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
});

// CLEAR CART
app.delete("/api/cart/:customerId", async (req, res) => {
    try {
        const cart = await Cart.findOneAndDelete({
            customerId: req.params.customerId
        });

        if (!cart) {
            return res.status(404).json({
                message: "Cart not found"
            });
        }

        res.status(200).json({
            message: "Cart cleared"
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ===============================
// MODULE 3: ORDER MANAGEMENT
// ===============================

// PLACE ORDER
app.post("/api/orders", async (req, res) => {
    try {
        const { customerId } = req.body;

        if (!customerId) {
            return res.status(400).json({
                message: "Customer ID required"
            });
        }

        const cart = await Cart.findOne({ customerId });

        if (!cart || cart.items.length === 0) {
            return res.status(404).json({
                message: "Cart is empty"
            });
        }

        let totalAmount = 0;
        const orderItems = [];
        const products = [];

        // CHECK STOCK AND CALCULATE TOTAL
        for (const item of cart.items) {
            const product = await Product.findById(item.productId);

            if (!product || product.stock < item.quantity) {
                return res.status(400).json({
                    message: "Product unavailable or insufficient stock"
                });
            }

            totalAmount += product.price * item.quantity;

            orderItems.push({
                productId: product._id,
                productName: product.productName,
                quantity: item.quantity,
                price: product.price
            });

            products.push({
                product,
                quantity: item.quantity
            });
        }

        // REDUCE STOCK
        for (const item of products) {
            item.product.stock -= item.quantity;
            await item.product.save();
        }

        // CREATE ORDER
        const order = await Order.create({
            customerId,
            items: orderItems,
            totalAmount
        });

        // CLEAR CART
        await Cart.findOneAndDelete({ customerId });

        res.status(201).json({
            message: "Order placed successfully",
            order
        });

    } catch (err) {
        res.status(400).json({ error: err.message });
    }
});

// GET CUSTOMER ORDERS
app.get("/api/orders/:customerId", async (req, res) => {
    try {
        const orders = await Order.find({
            customerId: req.params.customerId
        });

        res.status(200).json(orders);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// GET ORDER BY ID
app.get("/api/order/:id", async (req, res) => {
    try {
        const order = await Order.findById(req.params.id);

        if (!order) {
            return res.status(404).json({
                message: "Order not found"
            });
        }

        res.status(200).json(order);
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
});

// ===============================
// START SERVER
// ===============================

const PORT = process.env.PORT || 3005;

app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});