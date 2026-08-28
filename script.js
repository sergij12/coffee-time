const cartCountEl = document.getElementById("cartCount");
const cartItemsEl = document.getElementById("cartItems");
const cartTotalEl = document.getElementById("cartTotal");
const cartModal = document.getElementById("cartModal");
const cartOverlay = document.getElementById("cartOverlay");
const openCartBtn = document.getElementById("openCart");
const closeCartBtn = document.getElementById("closeCart");
const cartCheckoutBtn = document.getElementById("checkoutBtn");
const checkoutModal = document.getElementById("checkoutModal");
const checkoutOverlay = document.getElementById("checkoutOverlay");
const closeCheckoutBtn = document.getElementById("closeCheckout");
const menuToggle = document.getElementById("menuToggle");
const mainNav = document.getElementById("mainNav");
const themeToggle = document.getElementById("themeToggle");

let cart = [];

function updateCart() {
    const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
    const totalPrice = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);

    cartCountEl.textContent = totalItems;
    cartTotalEl.textContent = `${totalPrice} грн`;

    if (cart.length === 0) {
        cartItemsEl.innerHTML = '<p class="empty-cart">Кошик порожній</p>';
        return;
    }

    cartItemsEl.innerHTML = cart.map(item => `
        <div class="cart-item">
            <div>
                <strong>${item.name}</strong>
                <span>${item.quantity} × ${item.price} грн</span>
            </div>
            <button class="remove-item" type="button" data-name="${item.name}">✕</button>
        </div>
    `).join("");

    document.querySelectorAll(".remove-item").forEach(button => {
        button.addEventListener("click", function() {
            const itemName = this.dataset.name;
            const item = cart.find(product => product.name === itemName);

            if (!item) {
                return;
            }

            if (item.quantity > 1) {
                item.quantity -= 1;
            } else {
                cart = cart.filter(product => product.name !== itemName);
            }

            updateCart();
        });
    });
}

function openCart() {
    cartModal.classList.add("open");
    cartModal.setAttribute("aria-hidden", "false");
}

function closeCart() {
    cartModal.classList.remove("open");
    cartModal.setAttribute("aria-hidden", "true");
}

function addToCart(name, price) {
    const existingItem = cart.find(item => item.name === name);

    if (existingItem) {
        existingItem.quantity += 1;
    } else {
        cart.push({ name, price, quantity: 1 });
    }

    updateCart();
    openCart();
}

function orderCoffee() {
    document.getElementById("menu").scrollIntoView({ behavior: "smooth" });
    closeCart();
    closeCheckout();
    alert("Дякуємо! Ваше замовлення прийнято ☕");
}

function openCheckout() {
    if (cart.length === 0) {
        alert("Спочатку додайте хоча б один напій до кошика.");
        return;
    }

    closeCart();
    checkoutModal.classList.add("open");
    checkoutModal.setAttribute("aria-hidden", "false");
}

function closeCheckout() {
    checkoutModal.classList.remove("open");
    checkoutModal.setAttribute("aria-hidden", "true");
}

function sendForm(event) {
    event.preventDefault();

    const name = document.getElementById("name").value.trim();
    const phone = document.getElementById("phone").value.trim();
    const message = document.getElementById("message").value.trim();

    if (!name || !phone || !message) {
        alert("Будь ласка, заповніть усі поля!");
        return;
    }

    alert("Дякуємо! Ми зв'яжемося з вами найближчим часом.");
    document.getElementById("contactForm").reset();
}

function handleCheckoutSubmit(event) {
    event.preventDefault();

    const name = document.getElementById("checkoutName").value.trim();
    const phone = document.getElementById("checkoutPhone").value.trim();
    const address = document.getElementById("checkoutAddress").value.trim();

    if (!name || !phone || !address) {
        alert("Будь ласка, заповніть усі поля в оформленні.");
        return;
    }

    const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
    alert(`Замовлення на ${total} грн оформлене! Дякуємо, ${name}!`);
    cart = [];
    updateCart();
    closeCheckout();
    document.getElementById("checkoutForm").reset();
}

const menuButtons = document.querySelectorAll(".menu-order-btn");

menuButtons.forEach(function(button) {
    button.addEventListener("click", function() {
        const card = button.closest(".card");
        const productName = card.dataset.name;
        const price = Number(card.dataset.price);
        addToCart(productName, price);
    });
});

openCartBtn.addEventListener("click", openCart);
closeCartBtn.addEventListener("click", closeCart);
cartOverlay.addEventListener("click", closeCart);
cartCheckoutBtn.addEventListener("click", openCheckout);
closeCheckoutBtn.addEventListener("click", closeCheckout);
checkoutOverlay.addEventListener("click", closeCheckout);

document.getElementById("checkoutForm").addEventListener("submit", handleCheckoutSubmit);

menuToggle.addEventListener("click", function() {
    mainNav.classList.toggle("open");
    menuToggle.classList.toggle("active");
});

const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
if (prefersDark) {
    document.body.classList.add("dark-theme");
    themeToggle.textContent = "☀";
}

themeToggle.addEventListener("click", function() {
    document.body.classList.toggle("dark-theme");
    themeToggle.textContent = document.body.classList.contains("dark-theme") ? "☀" : "☼";
});

const slides = document.querySelectorAll(".slide");
const dots = document.querySelectorAll(".dot");
const prevBtn = document.querySelector(".slider-btn.prev");
const nextBtn = document.querySelector(".slider-btn.next");
let currentSlide = 0;

function showSlide(index) {
    currentSlide = (index + slides.length) % slides.length;

    slides.forEach((slide, i) => {
        slide.classList.toggle("active", i === currentSlide);
    });

    dots.forEach((dot, i) => {
        dot.classList.toggle("active", i === currentSlide);
    });
}

prevBtn.addEventListener("click", function() {
    showSlide(currentSlide - 1);
});

nextBtn.addEventListener("click", function() {
    showSlide(currentSlide + 1);
});

dots.forEach((dot, index) => {
    dot.addEventListener("click", function() {
        showSlide(index);
    });
});

setInterval(function() {
    showSlide(currentSlide + 1);
}, 4000);

const revealItems = document.querySelectorAll(".reveal");

const revealObserver = new IntersectionObserver(function(entries) {
    entries.forEach(function(entry) {
        if (entry.isIntersecting) {
            entry.target.classList.add("visible");
            revealObserver.unobserve(entry.target);
        }
    });
}, {
    threshold: 0.2
});

revealItems.forEach(function(item) {
    revealObserver.observe(item);
});

document.getElementById("contactForm").addEventListener("submit", sendForm);
updateCart();