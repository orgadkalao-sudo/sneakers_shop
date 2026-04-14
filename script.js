const $ = s => document.querySelector(s);
const $$ = s => document.querySelectorAll(s);
const cart = {};
const productColors = {};
const colorStock = {};
const wishlist = {};
const currencyConfig = {
    EUR: { symbol: '€', rate: 1 },
    XOF: { symbol: 'F CFA', rate: 656 }, // 1 EUR = ~656 FCFA
    USD: { symbol: '$', rate: 1.08 } // 1 EUR = ~1.08 USD
};
let currentCurrency = localStorage.getItem('selectedCurrency') || 'EUR';

function formatPrice(amountInEUR) {
    const config = currencyConfig[currentCurrency];
    const converted = amountInEUR * config.rate;
    
    if (currentCurrency === 'XOF') {
        return `${converted.toLocaleString('fr-FR', {maximumFractionDigits: 0})} ${config.symbol}`;
    } else {
        return `${config.symbol}${converted.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;
    }
}

function generateOrderSummary() {
    const entries = Object.entries(cart).filter(([, v]) => v.qty > 0);
    if (entries.length === 0) return '';
    
    let summary = `COMMANDE - ${new Date().toLocaleDateString('fr-FR')}\n`;
    summary += '========================================\n\n';
    
    entries.forEach(([key, item], index) => {
        const name = item.baseName || key;
        const color = item.color || 'Standard';
        const price = formatPrice(item.price);
        const qty = item.qty;
        const lineTotal = item.price * qty;
        
        summary += `${index + 1}. ${name}\n`;
        summary += `   Couleur: ${color}\n`;
        summary += `   Quantité: ${qty}\n`;
        summary += `   Prix unitaire: ${price}\n`;
        summary += `   Sous-total: ${formatPrice(lineTotal)}\n\n`;
    });
    
    const total = entries.reduce((sum, [, item]) => sum + (item.price * item.qty), 0);
    summary += '----------------------------------------\n';
    summary += `TOTAL À PAYER: ${formatPrice(total)}\n\n`;
    summary += 'Je confirme cette commande. Merci de me contacter pour finaliser le paiement.';
    
    return summary;
}

function parseColors(colorString) {
    if (!colorString) return [];
    return colorString.split(',').map((item, index) => {
        const parts = item.split(':');
        if (parts.length === 2) {
            return { name: parts[0].trim(), hex: parts[1].trim(), id: index };
        } else {
            const defaultColors = ['#ff6b6b', '#4ecdc4', '#45b7d1', '#f9ca24', '#6c5ce7', '#a29bfe'];
            return { 
                name: parts[0].trim(), 
                hex: defaultColors[index % defaultColors.length],
                id: index 
            };
        }
    });
}

function parseImages(imageString) {
    if (!imageString) return null;
    try {
        return JSON.parse(imageString);
    } catch (e) {
        return null;
    }
}

function parseColorStock(stockString) {
    const stocks = {};
    if (!stockString) return stocks;
    stockString.split(',').forEach(item => {
        const [color, qty] = item.split(':');
        if (color && qty !== undefined) {
            stocks[color.trim()] = parseInt(qty) || 0;
        }
    });
    return stocks;
}
const setActive = id => $$('.nav-link').forEach(
    a => a.classList.toggle(
        'active', a.getAttribute('href') ===`#${id}`
    )
);
const showToast = msg => {
    const t = $('#toast');
    $('#toastMessage').textContent = msg;
    t.classList.add('show');
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => t.classList.remove('show'), 1800)
};

function scrollToSection(id) {
    document.getElementById(id)?.scrollIntoView({behavior: 'smooth' });
    setActive(id);
}

function updateStockUI(card) {
    const s = +card.dataset.stock;
    let el = card.querySelector('.stock-status');
    if (!el) {
        el = document.createElement('p');
        el.className = 'stock-status';
        const priceEl = card.querySelector('.price');
        priceEl?.before(el);
    }
    if (s <= 0) {
        el.textContent = 'Stock épuisé 😔';
        el.className = 'stock-status out';
        card.querySelectorAll('.btn[data-cart],#qvAddBtn').forEach(b => b && (b.disabled = true));
        return;
    }
    if (s <= 3) {
        el.textContent = `Il reste seulement ${s} exemplaires 😱 faites vite votre commande`;
        el.className = 'stock-status low';
    } else {
        el.textContent = `Disponible`;
        el.className = 'stock-status in';
    }
}

function initColorSelectors() {
    document.querySelectorAll('.product-card[data-colors]').forEach(card => {
        const colorsData = card.dataset.colors;
        const stockData = card.dataset.colorStock;
        const imagesData = card.dataset.images;
        const colors = parseColors(colorsData);
        const images = parseImages(imagesData);
        const productName = card.querySelector('h3')?.textContent?.trim();
        
        if (colors.length === 0 || !productName) return;
        
        const colorStocks = parseColorStock(stockData);
        colorStock[productName] = {};
        
        const availableColors = colors.map(color => {
            const specificStock = colorStocks[color.name];
            const stock = specificStock !== undefined ? specificStock : (parseInt(card.dataset.stock) || 10);
            colorStock[productName][color.name] = stock;
            return { ...color, stock, available: stock > 0 };
        }).filter(c => c.available);
        
        if (availableColors.length === 0) {
            card.classList.add('color-unavailable');
            return;
        }
        
        if (images) card.dataset.imagesObj = JSON.stringify(images);
        
        // Create container
        const container = document.createElement('div');
        container.className = 'color-selector-container';
        
        const label = document.createElement('p');
        label.className = 'color-label-text';
        label.textContent = `${availableColors.length} Couleurs disponibles :`;
        container.appendChild(label);
        
        const selector = document.createElement('div');
        
        // Choose layout based on color count
        if (availableColors.length <= 4) {
            // Standard flex layout
            selector.className = 'color-selector';
        } else if (availableColors.length <= 8) {
            // Horizontal scroll
            selector.className = 'color-selector scrollable';
        } else {
            // Grid with dropdown for extras
            selector.className = 'color-selector grid-layout';
        }
        
        // Add colors (limit to 6 for grid, show all for scroll)
        const displayColors = availableColors.length > 8 ? availableColors.slice(0, 6) : availableColors;
        
        displayColors.forEach((color, idx) => {
            const btn = document.createElement('button');
            btn.className = 'color-option-btn';
            if (idx === 0) {
                btn.classList.add('active');
                productColors[productName] = color.name;
            }
            
            // Compact style for many colors
            if (availableColors.length > 6) {
                btn.classList.add('compact');
            }
            
            btn.innerHTML = `
                ${availableColors.length <= 6 ? `<span class="color-dot" style="background-color: ${color.hex}"></span>` : ''}
                <span class="color-name">${color.name}</span>
                ${color.stock <= 3 ? `<span class="stock-badge low">${color.stock}</span>` : ''}
            `;
            
            btn.onclick = (e) => {
                e.stopPropagation();
                selectColorBtn(card, color, btn, displayColors, productName, images);
            };
            
            selector.appendChild(btn);
        });
        
        // Add "View all" for 8+ colors
        if (availableColors.length > 8) {
            const viewAllBtn = document.createElement('button');
            viewAllBtn.className = 'color-option-btn view-all-btn';
            viewAllBtn.innerHTML = `<span class="color-name">Voir tout ↓</span>`;
            viewAllBtn.onclick = () => {
                // Expand selector to show all colors
                selector.classList.toggle('expanded');
                selector.style.maxHeight = selector.classList.contains('expanded') ? '300px' : '80px';
                viewAllBtn.innerHTML = selector.classList.contains('expanded') ? 
                    `<span class="color-name">Réduire ↑</span>` : 
                    `<span class="color-name">Voir tout ↓</span>`;
            };
            selector.appendChild(viewAllBtn);
        }
        
        container.appendChild(selector);
        
        const priceEl = card.querySelector('.price');
        if (priceEl) {
            priceEl.before(container);
        }
        
        if (availableColors[0]) {
            updateProductImage(card, availableColors[0].name, images);
        }
    });
}

function showColorDropdown(card, hiddenColors, triggerBtn) {
    // Remove existing dropdown
    const existing = card.querySelector('.color-dropdown');
    if (existing) {
        existing.remove();
        return;
    }
    
    // Create dropdown
    const dropdown = document.createElement('div');
    dropdown.className = 'color-dropdown';
    
    hiddenColors.forEach(color => {
        const btn = document.createElement('button');
        btn.className = 'color-dropdown-item';
        btn.innerHTML = `
            <span class="color-dot" style="background-color: ${color.hex}"></span>
            <span class="color-name">${color.name}</span>
            ${color.stock <= 3 ? `<span class="stock-badge low">${color.stock}</span>` : ''}
        `;
        btn.onclick = () => {
            selectColorBtn(card, color, btn, hiddenColors, productName, images);
            dropdown.remove();
        };
        dropdown.appendChild(btn);
    });
    
    // Position below trigger button
    triggerBtn.parentNode.appendChild(dropdown);
    
    // Close when clicking outside
    setTimeout(() => {
        document.addEventListener('click', function closeDropdown(e) {
            if (!dropdown.contains(e.target)) {
                dropdown.remove();
                document.removeEventListener('click', closeDropdown);
            }
        });
    }, 10);
}

function selectColorBtn(card, color, activeBtn, allColors, productName, images) {
    // Update active state
    card.querySelectorAll('.color-option-btn').forEach(btn => btn.classList.remove('active'));
    activeBtn.classList.add('active');
    
    // Store selection
    productColors[productName] = color.name;
    
    // Update image with transition
    updateProductImage(card, color.name, images);
    
    // Update any indicators
    const indicator = card.querySelector('.selected-color');
    if (indicator) {
        indicator.textContent = `Couleur: ${color.name}`;
    }
    
    showToast(`${color.name} sélectionné`);
}

function updateProductImage(card, colorName, images) {
    if (!images) return;
    
    const img = card.querySelector('img');
    const colorKey = colorName.toLowerCase().trim();
    
    if (images[colorKey]) {
        // Fade out, change src, fade in
        img.style.opacity = '0.7';
        img.style.transform = 'scale(0.95)';
        
        setTimeout(() => {
            img.src = images[colorKey];
            img.onload = () => {
                img.style.opacity = '1';
                img.style.transform = 'scale(1)';
            };
            // Fallback if image error
            img.onerror = () => {
                img.src = 'https://via.placeholder.com/600x400/0b3f7f/ffffff?text=Image+non+disponible';
                img.style.opacity = '1';
            };
        }, 200);
    }
}

function updateColorIndicator(card, colorName) {
    const indicator = card.querySelector('.selected-color');
    if (indicator) {
        indicator.textContent = `Couleur : ${colorName}`;
    }
}
function selectColor(card, color, activeSwatch, allColors, productName) {
    const img = card.querySelector('img');
    const imagesData = card.dataset.imagesObj ? JSON.parse(card.dataset.imagesObj) : null;
    const stock = colorStock[productName]?.[color.name] || 0;
    
    if (stock <= 0) {
        showToast(`Désolé, ${color.name} est épuisé`);
        return;
    }
    
    card.querySelectorAll('.color-swatch').forEach(s => {
        s.classList.remove('active');
        const sColor = s.dataset.color;
        const sStock = colorStock[productName]?.[sColor] || 0;
        if (sStock <= 0) {
            s.classList.add('out-of-stock');
        }
    });
    activeSwatch.classList.add('active');
    
    updateColorIndicator(card, color.name);
    productColors[productName] = color.name;
    
    if (stock > 0) {
        card.classList.remove('color-unavailable');
    }
    
    if (imagesData && imagesData[color.name.toLowerCase()]) {
        img.classList.add('changing');
        setTimeout(() => {
            img.src = imagesData[color.name.toLowerCase()];
            img.classList.remove('changing');
        }, 200);
    }
    
    const indicator = card.querySelector('.selected-color');
    if (indicator && stock <= 3) {
        indicator.innerHTML = `Couleur: ${color.name} <span style="color:#ff6b6b">(${stock} restant${stock > 1 ? 's' : ''})</span>`;
    }
    
    showToast(`Couleur: ${color.name}`);
}

function updateColorSwatchUI(card, productName, colorName, newStock) {
    const swatches = card.querySelectorAll('.color-swatch');
    swatches.forEach(swatch => {
        if (swatch.dataset.color === colorName) {
            let badge = swatch.querySelector('.color-stock-badge');
            if (newStock <= 3 && newStock > 0) {
                if (!badge) {
                    badge = document.createElement('span');
                    badge.className = 'color-stock-badge';
                    swatch.appendChild(badge);
                }
                badge.textContent = newStock;
                swatch.classList.add('low-stock');
            } else if (newStock <= 0) {
                swatch.classList.add('out-of-stock');
                swatch.classList.remove('low-stock');
                if (badge) badge.remove();
                selectNextAvailableColor(card, productName);
            } else {
                if (badge) badge.remove();
                swatch.classList.remove('low-stock');
            }
        }
    });
    
    if (productColors[productName] === colorName) {
        const indicator = card.querySelector('.selected-color');
        if (indicator) {
            if (newStock <= 3 && newStock > 0) {
                indicator.innerHTML = `Couleur: ${colorName} <span style="color:#ff6b6b">(${newStock} restant${newStock > 1 ? 's' : ''})</span>`;
            } else if (newStock <= 0) {
                indicator.innerHTML = `Couleur: ${colorName} <span style="color:#ff6b6b">(Épuisé)</span>`;
            }
        }
    }
}

function selectNextAvailableColor(card, productName) {
    const colors = card.querySelectorAll('.color-swatch');
    for (let swatch of colors) {
        const colorName = swatch.dataset.color;
        if (colorStock[productName]?.[colorName] > 0) {
            swatch.click();
            return;
        }
    }
    card.classList.add('color-unavailable');
}

function updateAllPrices() {
    document.querySelectorAll('.product-card').forEach(card => {
        const priceInEUR = parseFloat(card.dataset.price);
        const discount = parseFloat(card.dataset.discount) || 0;
        const finalPrice = priceInEUR * (1 - discount / 100);
        let oldPriceInEUR;
        
        const priceEl = card.querySelector('.price');
        if (priceEl && !priceEl.querySelector('.old-price')) {
            priceEl.textContent = formatPrice(priceInEUR);
        } else if (priceEl) {
            oldPriceInEUR = priceInEUR / (1 - discount / 100);
            priceEl.innerHTML = `<span class="old-price">${formatPrice(oldPriceInEUR)}</span>${formatPrice(finalPrice)}`;
        }
        
        const dealRow = card.querySelector('.deal-row');
        if (dealRow) {
            const actualOldPrice = oldPriceInEUR || (priceInEUR / (1 - discount / 100));
            const saveAmount = actualOldPrice - finalPrice;
            const saveEl = dealRow.querySelector('.save-amount');
            if (saveEl) {
                const convertedSave = (saveAmount / currencyConfig.EUR.rate) * currencyConfig[currentCurrency].rate;
                saveEl.textContent = `Economisez jusqu'à ${formatPrice(convertedSave)}`;
            }
        }
    });
    
    updateCartUI();
}

function updateCartUI() {
    const itemsEl = $('#cartItems');
    const subtotalEl = $('#cartTotal');
    const badge = $('.cart-icon .count-badge');
    const entries = Object.entries(cart).filter(([, v]) => v.qty > 0);
    const totalQty = entries.reduce((n, [, v]) => n + v.qty, 0);
    const subtotal = entries.reduce((n, [, v]) => n + v.qty * v.price, 0);
    badge.textContent = totalQty;
    subtotalEl.textContent = formatPrice(subtotal);
    if (!entries.length) {
        itemsEl.innerHTML = '<p class="empty-cart">Votre panier est vide.</p>';
        return;
    }
    itemsEl.innerHTML = entries.map(([k, v]) => `
        <div class="cart-row" data-key="${k}">
            <div>
                <strong>${v.baseName || k}</strong>
                <p style="font-size: 0.75rem; color: var(--muted); margin-top:2px;">
                    <i class="fas fa-palette" style="margin-right: 4px;"></i>${v.color || 'Standard'}
                </p>
                <p>${formatPrice(v.price)}</p>
            </div>
            <div class="qty-ctl">
                <button data-action="dec">-</button>
                <span>${v.qty}</span>
                <button data-action="inc">+</button>
            </div>
            <button class="remove-item" data-action="remove"><i class="fas fa-trash"></i></button>
        </div>
    `).join('');
}

function addToCart(name, card) {
    if (!card) return;
    
    const selectedColor = productColors[name] || 'Default';
    const cartKey = `${name}-${selectedColor}`;
    
    let currentStock;
    if (colorStock[name] && colorStock[name][selectedColor] !== undefined) {
        currentStock = colorStock[name][selectedColor];
    } else {
        currentStock = parseInt(card.dataset.stock) || 0;
    }
    
    if (currentStock <= 0) {
        showToast(`${name} (${selectedColor}) est épuisé`);
        card.classList.add('color-unavailable');
        return;
    }
    
    if (colorStock[name] && colorStock[name][selectedColor] !== undefined) {
        colorStock[name][selectedColor]--;
        updateColorSwatchUI(card, name, selectedColor, colorStock[name][selectedColor]);
    }
    
    const generalStock = parseInt(card.dataset.stock) || 0;
    if (generalStock > 0) {
        card.dataset.stock = String(generalStock - 1);
        updateStockUI(card);
    }
    
    const price = +card.dataset.price || 0;
    cart[cartKey] = cart[cartKey] || { qty: 0, price, card, color: selectedColor, baseName: name };
    cart[cartKey].qty += 1;
    
    updateCartUI();
    showToast(`${name} (${selectedColor}) ajouté au panier`);
}

function addToWishlist(name, card) {
    if (!name) return;
    
    // Check if already in wishlist
    if (wishlist[name]) {
        showToast(`${name} est déjà dans vos favoris`);
        return;
    }
    
    // Add to wishlist
    const price = card ? parseFloat(card.dataset.price) || 0 : 0;
    const image = card ? card.querySelector('img')?.src : '';
    const color = productColors[name] || 'Default';
    
    wishlist[name] = {
        name: name,
        price: price,
        image: image,
        color: color,
        card: card,
        addedAt: Date.now()
    };

    const btn = document.querySelector(`[data-wish="${name}"]`);
    if (btn) {
        btn.classList.add('active');
        btn.innerHTML = '<i class="fas fa-heart"></i>';
    }
    
    updateWishlistUI();
    updateWishlistBadge();
    showToast(`${name} ajouté aux favoris ❤️`);
}

function removeFromWishlist(name) {
    if (!wishlist[name]) return;
    
    delete wishlist[name];
    updateWishlistUI();
    updateWishlistBadge();
    showToast(`${name} retiré des favoris`);
    
    const btn = document.querySelector(`[data-wish="${name}"]`);
    if (btn) {
        btn.classList.remove('active');
        btn.innerHTML = '<i class="far fa-heart"></i>';
    }
}

function updateWishlistUI() {
    const drawer = $('#wishlistDrawer');
    const itemsEl = $('#wishlistItems');
    const emptyEl = $('#wishlistEmpty');
    
    const entries = Object.values(wishlist);
    
    // Show/hide empty message
    if (entries.length === 0) {
        if (itemsEl) itemsEl.innerHTML = '';
        if (emptyEl) emptyEl.style.display = 'block';
        return;
    }
    
    if (emptyEl) emptyEl.style.display = 'none';
    
    if (itemsEl) {
        itemsEl.innerHTML = entries.map(item => `
            <div class="wishlist-row" data-key="${item.name}">
                <img src="${item.image}" alt="${item.name}" onerror="this.src='https://via.placeholder.com/80x80/0b3f7f/ffffff?text=No+Image'">
                <div class="wishlist-info">
                    <strong>${item.name}</strong>
                    <p class="wishlist-color"><i class="fas fa-palette"></i> ${item.color}</p>
                    <p class="wishlist-price">${formatPrice(item.price)}</p>
                </div>
                <div class="wishlist-actions">
                    <button class="btn btn-secondary btn-sm move-to-cart" data-action="tocart">
                        <i class="fas fa-shopping-cart"></i>
                    </button>
                    <button class="btn btn-ghost btn-sm remove-wish" data-action="remove">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </div>
        `).join('');
    }
}

function updateWishlistBadge() {
    const badge = $('.wishlist-icon .count-badge');
    if (badge) {
        const count = Object.keys(wishlist).length;
        badge.textContent = count;
        badge.style.display = count > 0 ? 'grid' : 'none';
    }
}

function openWishlistDrawer() {
    const drawer = $('#wishlistDrawer');
    const overlay = $('#overlay');
    if (drawer && overlay) {
        drawer.classList.add('open');
        overlay.classList.add('show');
    }
    updateWishlistUI();
}

function closeWishlistDrawer() {
    const drawer = $('#wishlistDrawer');
    const overlay = $('#overlay');
    if (drawer) drawer.classList.remove('open');
    // Don't hide overlay if cart is open
    if (overlay && !$('#cartDrawer')?.classList.contains('open')) {
        overlay.classList.remove('show');
    }
}

document.addEventListener('DOMContentLoaded', () => {
    const menu = $('#navMenu');
    const overlay = $('#overlay');
    const drawer = $('#cartDrawer');
    const quickView = $('#quickViewModal');
    const stockpreset = {
        'New Balance': 270,'New Balance 550': 270,'New Balance 740v2': 270,'New Balance 9060': 270,'New Balance 190R': 270, 'Air Force 1': 150,'Adidas Superstar': 250, 'Nike Air Max Plus': 220,'Nike Air Max 1 SP': 250,'Nike Air Jordan 1 Low': 250,'Jordan Brand': 260,'Nike Hot Step 2': 250, 'Nike KD 18 Air Bakin': 250, 'Air Jordan 5 Awake NY': 250, 'Adidas Samba Og': 100, 'Puma RS-X': 24,'Vans': 170,'ASICS':300,'ASICS Gel-1130':300,
        'Reebok Instapump': 25, 'Saucony Progrid Triumph 4': 320, 'Bottega Veneta Orbit': 280,'Nike Air Max Plus': 220,'Nike Zoom Air Vomero 5': 220,'Nike Zoom Vomero 5': 220,'Nike P-6000 Metallic Silver': 220,'Converse SHAI 001':230,
        'Adidas Yeezy': 330, 'Balanciaga Runner': 260, 'Gucci Rhyton': 31,'Rick Owens Strobe Vintage Low':300,'Puma SpeedCat OG':175,'Nike Giannis Freak 7': 120,'Kobe 6 Protro':220, 'Nike Air Force 1 (Avec accessoires)': 150,
        'Crocs Personnalisés (Animés)':100, 'Crocs Personnalisés (Disney)':100, 'Crocs Personnalisés (Films)':100,'Crocs': 100, 'BirkenStock Milano Birko Flor': 180, 'BirkenStock Birko Flor': 280, 'BirkenStock Boston': 180, 'Hermes Oran': 165,
        'Coudière': 300, 'Jambière': 250, 'Bracelet de Poignet': 220, 'Anti Plis Chaussures': 180,
        'T-Shirt': 300, 'Tenues de BasketBall': 250, 'Tenues de FootBall': 220, 'Shorts': 180,
    };
    const currencySelect = $('#currencySelect');
    if (currencySelect) {
        currencySelect.value = currentCurrency;
        
        currencySelect.addEventListener('change', (e) => {
            currentCurrency = e.target.value;
            localStorage.setItem('selectedCurrency', currentCurrency);
            updateAllPrices();
            showToast(`Devise changée en ${currencyConfig[currentCurrency].symbol}`);
        });
    }
    const openDrawer = () => { drawer.classList.add('open'); overlay.classList.add('show'); };
    const closePanels = () => { 
        drawer.classList.remove('open'); 
        $('#wishlistDrawer')?.classList.remove('open');
        quickView.classList.remove('show');
        overlay.classList.remove('show'); 
    };

    $('.menu-btn').onclick = () => menu.classList.toggle('open');
    $$('.nav-link').forEach(a => a.onclick = e => {
        const id =a.getAttribute('href').slice(1);
        if (id && document.getElementById(id)) {
            e.preventDefault();
            scrollToSection(id);
            menu.classList.remove('open');
        }
    });
    $$('.btn[data-cart]').forEach(b => b.onclick = () => addToCart(b.dataset.cart, b.closest('.product-card')));
    $('.wishlist-icon').onclick = e => { e.preventDefault(); openWishlistDrawer(); };
    $('.cart-icon').onclick =e => { e.preventDefault(); openDrawer(); };
    $('#drawerClose').onclick = closePanels;
    $('#checkoutBtn').onclick = () => {
    // Check if cart is empty
    const entries = Object.entries(cart).filter(([, v]) => v.qty > 0);
    if (entries.length === 0) {
        showToast('Votre panier est vide');
        return;
    }
    
    closePanels();
    
    const summary = generateOrderSummary();
    
    scrollToSection('contact');
    
    setTimeout(() => {
        const messageTextarea = document.querySelector('#contactForm textarea[name="message"]');
        
        if (messageTextarea) {
            messageTextarea.value = summary;
            messageTextarea.focus();
            messageTextarea.style.boxShadow = '0 0 0 3px rgba(57, 189, 241, 0.5)';
            setTimeout(() => {
                messageTextarea.style.boxShadow = '';
            }, 1000);
        }
    }, 600);
    
    showToast('Veuillez compléter le formulaire pour finaliser votre commande');
    };

    $('#cartItems').onclick = e => {
        const act = e.target.closest('button')?.dataset.action;
        const row = e.target.closest('.cart-row');
        if (!act || !row) return;
        const key = row.dataset.key;
        const item = cart[key];
        if (!item) return;

        const productName = item.baseName || key.split('-')[0];
        const colorName = item.color || 'Default';
        if (act === 'inc') {
            if (colorStock[productName]?.[colorName] > 0){
                colorStock[productName][colorName]--;
                if (item.card) 
                    updateColorSwatchUI(item.card, productName, colorName, colorStock[productName][colorName]);
                return addToCart(productName, item.card);
            }
            else {
                showToast(`Stock insuffisant pour ${colorName}`);
                return;
            }
        } 
        if (act === 'dec') {
            item.qty = Math.max(0, item.qty - 1);
            if (colorStock[productName]) {
                colorStock[productName][colorName] = (colorStock[productName][colorName] || 0) + 1;
                if (item.card) 
                    updateColorSwatchUI(item.card, productName, colorName, colorStock[productName][colorName]);
            }
            if (item.card) {
                const currentStock = parseInt(item.card.dataset.stock) || 0;
                item.card.dataset.stock = String(currentStock + 1);
                updateStockUI(item.card);
            }
            if (!item.qty) delete cart[key];
        }
        if (act === 'remove') {
            if (colorStock[productName]) {
                colorStock[productName][colorName] = (colorStock[productName][colorName] || 0) + item.qty;
                if (item.card) 
                    updateColorSwatchUI(item.card, productName, colorName, colorStock[productName][colorName]);
            }
            if (item.card) {

                const currentStock = parseInt(item.card.dataset.stock)|| 0; 
                item.card.dataset.stock = String(currentStock + item.qty);
                updateStockUI(item.card);
            }
            delete cart[key];
        }
        updateCartUI();
    };
    $$('.wish-btn').forEach(b => b.onclick = () => {
        const card = b.closest('.product-card');
        const productName = card?.querySelector('h3')?.textContent?.trim() || b.dataset.wish;

        if (!productName) return;
        
        if (wishlist[productName]) {
            // Already in wishlist - remove it
            removeFromWishlist(productName);
            b.classList.remove('active');
            b.innerHTML = b.classList.contains('active') ? '<i class="fas fa-heart"></i>' : '<i class="far fa-heart"></i>';
        } else {
            // Add to wishlist
            addToWishlist(productName, card);
            b.classList.add('active');
            b.innerHTML = '<i class="fas fa-heart"></i>';
        }
    });

    // Image upload setup - ADD THIS BEFORE the onsubmit handler
    const imageUpload = $('#imageUpload');
    const imagePreview = $('#imagePreview');
    const messageTextarea = document.querySelector('#contactForm textarea[name="message"]');
    const MAX_IMAGES = 3;
    let uploadedImages = [];

    // File selection handler
    imageUpload?.addEventListener('change', (e) => {
        const files = Array.from(e.target.files);
    
        if (uploadedImages.length + files.length > MAX_IMAGES) {
            showToast(`Maximum ${MAX_IMAGES} images autorisées`);
            return;
        }
    
        files.forEach(file => {
            if (!file.type.startsWith('image/')) {
                showToast(`${file.name} n'est pas une image`);
                return;
            }
        
            if (file.size > 5 * 1024 * 1024) { // 5MB limit
                showToast(`${file.name} trop volumineux (max 5MB)`);
                return;
            }
        
            const reader = new FileReader();
            reader.onload = (e) => {
                uploadedImages.push({
                    name: file.name,
                    data: e.target.result,
                    size: (file.size / 1024).toFixed(1) + ' KB'
                });
                updateImagePreview();
            
                // Add reference to textarea
                if (messageTextarea) {
                    const currentText = messageTextarea.value;
                    const imgLine = `[📎 Image: ${file.name}]`;
                    messageTextarea.value = currentText + (currentText ? '\n' : '') + imgLine;
                }
            };
            reader.readAsDataURL(file);
        });
    
        imageUpload.value = ''; // Reset to allow same file reselection
    });

    // Preview update function
    function updateImagePreview() {
        if (!imagePreview) return;
    
        if (uploadedImages.length === 0) {
            imagePreview.innerHTML = '';
            imagePreview.style.display = 'none';
            return;
        }
    
        imagePreview.style.display = 'flex';
        imagePreview.innerHTML = uploadedImages.map((img, index) => `
            <div class="image-preview-item" data-index="${index}">
                <img src="${img.data}" alt="${img.name}">
                <button type="button" class="remove-img" onclick="removeImage(${index})">×</button>
                <span class="img-size">${img.size}</span>
            </div>
        `).join('');
    }

    // Global remove function
    window.removeImage = function(index) {
        const removed = uploadedImages[index];
        uploadedImages.splice(index, 1);
        updateImagePreview();
    
        // Remove from textarea text
        if (messageTextarea && removed) {
            const pattern = new RegExp(`\\n?\\[📎 Image: ${removed.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\]`);
            messageTextarea.value = messageTextarea.value.replace(pattern, '');
        }
    
        showToast('Image retirée');
    };

        $('.contact-form').onsubmit = e => { 
        e.preventDefault(); 
    
        const message = document.querySelector('#contactForm textarea[name="message"]')?.value || '';
        const name = document.querySelector('#contactForm input[name="name"]')?.value;
        const email = document.querySelector('#contactForm input[name="email"]')?.value;
        const isOrder = message.includes('COMMANDE');
    
        if (isOrder) {
            if (!name || !email) {
                showToast('Veuillez remplir votre nom et email pour la commande');
                return;
            }
        
        // Build WhatsApp message with images mention
        let whatsappMsg = `*NOUVELLE COMMANDE - Sneakers Pro*%0A%0A`;
        whatsappMsg += `*Date:* ${new Date().toLocaleDateString('fr-FR')}%0A`;
        whatsappMsg += `*Client:* ${name}%0A`;
        whatsappMsg += `*Email:* ${email}%0A%0A`;
        whatsappMsg += `*Détails:*%0A${message.replace(/\n/g, '%0A')}`;
        
        // Add image info if present
        if (uploadedImages.length > 0) {
            whatsappMsg += `%0A%0A*📎 PHOTOS JOINTES:* ${uploadedImages.length} image(s)`;
            whatsappMsg += `%0A(À envoyer séparément après ce message)`;
        }
        
        // Open WhatsApp
        const sellerPhone = '2250123456789'; // ← REPLACE WITH YOUR NUMBER
        window.open(`https://wa.me/${sellerPhone}?text=${whatsappMsg}`, '_blank');
        
        showToast('Redirection vers WhatsApp...');
        
        // Clear cart after order
        Object.keys(cart).forEach(key => delete cart[key]);
        updateCartUI();
        
    } else {
        // Regular message
        showToast('Message envoyé');
        
        // Log for debugging (remove in production)
        console.log('Message:', message);
        console.log('Images:', uploadedImages);
    }
    
    // Reset form and images
    uploadedImages = [];
    updateImagePreview();
    e.target.reset();
    };
    const fallback = 'https://via.placeholder.com/600x400/0b3f7f/ffffff?text=Sneakers+Pro+Product';
    document.querySelectorAll('.product-card img').forEach(img => {
        img.loading = 'lazy';
        img.referrerPolicy = 'no-referrer';
        img.onerror = () => {
            img.onerror = null;
            img.src = fallback;
        };
    });

    document.querySelectorAll('.product-card').forEach(card => {
        const title = card.querySelector('h3')?.textContent?.trim();
        if (!title) return;
        if (!card.dataset.stock) card.dataset.stock = String(stockpreset[title] ?? 6);
        updateStockUI(card);

        if (!card.querySelector('.quick-view')) {
            const qv = document.createElement('button');
            qv.className = 'btn quick-view';
            qv.textContent = 'Vue rapide du produit';
            qv.onclick = () => {
                $('#qvImage').src = card.querySelector('img').src;
                $('#qvTitle').textContent = title;
                $('#qvMeta').textContent = card.querySelector('p')?.textContent || '';
                const p = parseFloat(card.dataset.price);
                const d = parseFloat(card.dataset.discount) || 0;
                const priceEl = card.querySelector('.price');
                if (priceEl && p) {
                    if (d > 0) {
                        const oldPrice = p / (1 - d / 100);
                        priceEl.innerHTML = `<span class="old-price">${formatPrice(oldPrice)}</span>${formatPrice(p)}`;
                        let row = card.querySelector('.deal-row');
                        if (!row) {
                            row = document.createElement('div');
                            row.className = 'deal-row';
                            priceEl.before(row);
                        }
                        const saveAmount = oldPrice - p;
                        row.innerHTML = `<span class="discount-badge">-${d}%</span><span class ="save-amount">Economisez jusqu'à ${formatPrice(saveAmount)} sur ce produit</span>`;
                        row.style.display = 'flex'
                    } else {
                        priceEl.textContent = formatPrice(p);
                        const row = card.querySelector('.deal-row');
                        if (row) row.style.display = 'none';
                    }
                }
                const finalPrice = p * (1 - d / 100);
                $('#qvPrice').textContent = formatPrice(finalPrice);
                $('#qvStock').textContent = card.querySelector('.stock-status')?.textContent || '';
                const selectedColor = productColors[title] || 'Default';
                const colorSpecificStock = colorStock[title]?.[selectedColor];
                const isOutOfStock = colorSpecificStock !== undefined ? colorSpecificStock <= 0 : (+card.dataset.stock) <= 0;
                $('#qvAddBtn').disabled = isOutOfStock;
                $('#qvAddBtn').onclick = () => addToCart(card.querySelector('[data-cart]')?.dataset.cart || title, card);
                quickView.classList.add('show');
                overlay.classList.add('show');
            };
            card.appendChild(qv);
        }
    });
    $('#qvClose').onclick = closePanels;
    document.querySelectorAll('.product-card').forEach(card => {
        const p = parseFloat(card.dataset.price);
        const d = parseFloat(card.dataset.discount) || 0;
        const priceEl = card.querySelector('.price');       
        if (!priceEl || !p || !d) {
            if (priceEl && p) {
                priceEl.textContent = formatPrice(p);
            }
            return;
        }  
        const oldPrice = p / (1 - d / 100);
        const finalPrice = p;        
        priceEl.innerHTML = `<span class="old-price">${formatPrice(oldPrice)}</span>${formatPrice(finalPrice)}`;        
        let row = card.querySelector('.deal-row');
        if (!row) {
            row = document.createElement('div');
            row.className = 'deal-row';
            priceEl.before(row);
        }        
        const saveAmount = oldPrice - finalPrice;
        row.innerHTML = `<span class="discount-badge">-${d}%</span><span class="save-amount">Economisez jusqu'à ${formatPrice(saveAmount)}</span>`;
    });
    const ids = ['shop', 'sport', 'luxury', 'sandal', 'accessory','dressing', 'about', 'contact'];
    const io = new IntersectionObserver(entries => {
        entries.forEach(en => en.isIntersecting && setActive(en.target.id));
    }, { rootMargin: '-35% 0px -55% 0px', threshold: 0 });
    ids.forEach(id => document.getElementById(id) && io.observe(document.getElementById(id)));
    
    const searchInput = $('#searchInput');
    const categoryFilter = $('#categoryFilter');
    const sortPrice = $('#sortPrice');
    const shopGrid = $('#shopGrid');
    if (searchInput && categoryFilter && sortPrice && shopGrid) {
        const cards = [...shopGrid.querySelectorAll('.product-card')];
        const render = () => {
            const q = searchInput.value.trim().toLowerCase();
            const cat = categoryFilter.value;
            const sort = sortPrice.value;
            let list = cards.filter(c => {
                const name = c.querySelector('h3')?.textContent.toLowerCase() || '';
                const matchName = !q || name.includes(q);
                const matchCat = cat === 'all' || c.dataset.category === cat;
                return matchName && matchCat;
            });
            if (sort === 'low') list.sort((a,b) => +a.dataset.price - +b.dataset.price);
            if (sort === 'high') list.sort((a,b) => +b.dataset.price - +a.dataset.price);
            shopGrid.innerHTML = '';
            list.forEach(c => shopGrid.appendChild(c));
        };
        [searchInput, categoryFilter, sortPrice].forEach(el => el.addEventListener('input', render));
    };
    const reveal = new IntersectionObserver(entries => {
        entries.forEach(e => e.isIntersecting && e.target.classList.add('in-view'));
    }, {threshold: .14 });
    $$('.product-card, .section-title, .content, .contact-content').forEach(el => reveal.observe(el));

        // Wishlist drawer close button
    $('#wishlistClose')?.addEventListener('click', closeWishlistDrawer);
    
    // Wishlist item actions
    $('#wishlistItems')?.addEventListener('click', e => {
        const btn = e.target.closest('button');
        if (!btn) return;
        
        const row = btn.closest('.wishlist-row');
        const key = row?.dataset.key;
        const item = wishlist[key];
        
        if (btn.dataset.action === 'remove') {
            removeFromWishlist(key);
        } else if (btn.dataset.action === 'tocart' && item) {
            // Move to cart
            if (item.card) {
                addToCart(key, item.card);
            }
        }
    });
        // Move all wishlist to cart
    $('#moveAllToCart')?.addEventListener('click', () => {
        const entries = Object.entries(wishlist);
        if (entries.length === 0) {
            showToast('Votre liste de favoris est vide');
            return;
        }
        
        let added = 0;
        entries.forEach(([name, item]) => {
            if (item.card) {
                // Check if color is in stock
                const color = item.color || 'Default';
                const stock = colorStock[name]?.[color];
                
                if (stock === undefined || stock > 0) {
                    addToCart(name, item.card);
                    added++;
                } else {
                    showToast(`${name} (${color}) est épuisé`);
                }
            }
        });
        
        if (added > 0) {
            showToast(`${added} produit(s) ajouté(s) au panier`);
        }
    });
        // Sync wishlist buttons with stored wishlist
    Object.keys(wishlist).forEach(name => {
        const btn = document.querySelector(`[data-wish="${name}"]`);
        if (btn) {
            btn.classList.add('active');
            btn.innerHTML = '<i class="fas fa-heart"></i>';
        }
    });
    const toTop = $('#toTopBtn');
    const progress = $('#scrollProgress');
    const onScroll = () => {
        const h = document.documentElement;
        const pct = (h.scrollTop / (h.scrollHeight - h.clientHeight)) * 100;
        if (progress) progress.style.width = `${pct}%`;
        if (toTop) toTop.classList.toggle('show', h.scrollTop > 420);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    if (toTop) toTop.onclick = () => window.scrollTo({ top: 0, behavior: 'smooth'});

    const timerEl = $('#saleTimer');
    if (timerEl) {
        const key = 'flashSaleEndsAt';
        const now = Date.now();
        let endsAt = Number(localStorage.getItem(key));
        if (!endsAt || endsAt <= now) {
            endsAt = now + 24 * 60 * 60 * 1000;
            localStorage.setItem(key, String(endsAt));
        }
        const trick = () => {
            const left = Math.max(0, endsAt - Date.now());
            const h = Math.floor(left / 3600000);
            const m = Math.floor((left % 3600000) / 60000);
            const s = Math.floor((left % 60000) / 1000);
            timerEl.textContent = `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
            if (!left) {
                endsAt = Date.now() +24 * 60 * 60 * 1000;
                localStorage.setItem(key, String(endsAt));
            }
        };
        trick();
        setInterval(trick, 1000)
    }
    updateAllPrices();

    initColorSelectors();
});