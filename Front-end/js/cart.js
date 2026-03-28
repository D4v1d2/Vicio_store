(function attachCart(global) {
  const STORAGE_KEY = 'vicio_store_cart';

  function readCart() {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      const parsed = JSON.parse(raw || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function writeCart(items) {
    global.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    global.dispatchEvent(new CustomEvent('vicio-cart-updated', { detail: { items } }));
    return items;
  }

  function getItems() {
    return readCart();
  }

  function getCount() {
    return readCart().reduce((total, item) => total + Number(item.quantity || 0), 0);
  }

  function getSubtotal() {
    return readCart().reduce((total, item) => total + Number(item.price || 0) * Number(item.quantity || 0), 0);
  }

  function addItem(item) {
    const items = readCart();
    const index = items.findIndex(
      (entry) => String(entry.productId) === String(item.productId) && String(entry.sku) === String(item.sku)
    );

    if (index >= 0) {
      items[index].quantity = Number(items[index].quantity || 0) + Number(item.quantity || 1);
    } else {
      items.push({
        productId: item.productId,
        sku: item.sku,
        product: item.product,
        image: item.image || '',
        category: item.category || '',
        size: item.size || '',
        color: item.color || '',
        price: Number(item.price || 0),
        quantity: Math.max(1, Number(item.quantity) || 1)
      });
    }

    return writeCart(items);
  }

  function setQuantity(productId, sku, quantity) {
    const items = readCart();
    const nextQuantity = Math.max(1, Number(quantity) || 1);
    const updated = items.map((item) =>
      String(item.productId) === String(productId) && String(item.sku) === String(sku)
        ? { ...item, quantity: nextQuantity }
        : item
    );

    return writeCart(updated);
  }

  function removeItem(productId, sku) {
    const items = readCart().filter(
      (item) => !(String(item.productId) === String(productId) && String(item.sku) === String(sku))
    );

    return writeCart(items);
  }

  function clear() {
    return writeCart([]);
  }

  global.vicioCart = {
    addItem,
    clear,
    getCount,
    getItems,
    getSubtotal,
    removeItem,
    setQuantity
  };
})(window);
