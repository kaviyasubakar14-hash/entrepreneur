export const LOW_STOCK_THRESHOLD = 5;

export function buildLowStockMessage(productName, currentStock) {
  const safeName = String(productName || 'Product').trim() || 'Product';
  const qty = Math.max(0, Math.floor(Number(currentStock) || 0));
  const unitLabel = qty === 1 ? 'unit' : 'units';
  return `Low Stock Alert! ${safeName} has only ${qty} ${unitLabel} remaining. Please restock soon.`;
}

export function formatNotificationRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    notification_id: row.id,
    user_id: row.user_id,
    founder_id: row.user_id,
    business_id: row.business_id || null,
    product_id: row.product_id || null,
    product_name: row.product_name || null,
    notification_type: row.notification_type || 'general',
    title: row.title || (row.notification_type === 'low_stock' ? 'Low Stock Alert' : 'Notification'),
    message: row.message || '',
    current_stock: row.current_stock ?? null,
    is_read: Boolean(row.is_read),
    read: Boolean(row.is_read),
    is_active_alert: Boolean(row.is_active_alert),
    created_at: row.created_at,
  };
}

/**
 * Evaluates a single product's latest stock against LOW_STOCK_THRESHOLD (5 units):
 * - stock >= 5: resets any active low-stock alert so a future drop triggers a new alert.
 * - stock < 5 (0–4):
 *     - if an active low-stock alert already exists for (founder, business, product),
 *       updates its message & current_stock in place (NO duplicate created!).
 *     - if no active alert exists, inserts a new unread low-stock notification.
 */
export async function evaluateProductLowStock(
  supabaseAdmin,
  { founderId, businessId = null, productId, productName, currentStock }
) {
  if (!supabaseAdmin || !founderId) {
    return { action: 'skipped', reason: 'missing_founder' };
  }

  const cleanProductId = String(productId || '').trim();
  const cleanProductName = String(productName || 'Product').trim() || 'Product';
  if (!cleanProductId) {
    return { action: 'skipped', reason: 'missing_product_id' };
  }

  const stock = Math.max(0, Math.floor(Number(currentStock) || 0));

  // Locate any active low-stock alert for this founder + business + product
  let activeQuery = supabaseAdmin
    .from('notifications')
    .select('*')
    .eq('user_id', founderId)
    .eq('notification_type', 'low_stock')
    .eq('is_active_alert', true)
    .eq('product_id', cleanProductId);

  if (businessId) {
    activeQuery = activeQuery.eq('business_id', businessId);
  } else {
    activeQuery = activeQuery.is('business_id', null);
  }

  const { data: existing, error: findErr } = await activeQuery.maybeSingle();
  if (findErr) {
    throw findErr;
  }

  // Case 1: Stock replenished to >= 5 -> reset active alert status
  if (stock >= LOW_STOCK_THRESHOLD) {
    if (existing) {
      const { error: resetErr } = await supabaseAdmin
        .from('notifications')
        .update({ is_active_alert: false, current_stock: stock })
        .eq('id', existing.id)
        .eq('user_id', founderId);
      if (resetErr) throw resetErr;
      return {
        action: 'reset',
        threshold: LOW_STOCK_THRESHOLD,
        productId: cleanProductId,
        currentStock: stock,
      };
    }
    return {
      action: 'healthy',
      threshold: LOW_STOCK_THRESHOLD,
      productId: cleanProductId,
      currentStock: stock,
    };
  }

  // Case 2: Stock < 5 (0–4)
  const message = buildLowStockMessage(cleanProductName, stock);

  // Active alert already exists -> update remaining quantity in place (no duplicate!)
  if (existing) {
    const { data: updated, error: updErr } = await supabaseAdmin
      .from('notifications')
      .update({
        product_name: cleanProductName,
        current_stock: stock,
        message,
      })
      .eq('id', existing.id)
      .eq('user_id', founderId)
      .select()
      .single();

    if (updErr) throw updErr;
    return {
      action: 'updated',
      threshold: LOW_STOCK_THRESHOLD,
      productId: cleanProductId,
      currentStock: stock,
      notification: formatNotificationRow(updated),
    };
  }

  // No active alert -> insert new unread low-stock notification
  const { data: created, error: insErr } = await supabaseAdmin
    .from('notifications')
    .insert({
      user_id: founderId,
      business_id: businessId || null,
      product_id: cleanProductId,
      product_name: cleanProductName,
      notification_type: 'low_stock',
      title: 'Low Stock Alert',
      message,
      current_stock: stock,
      is_read: false,
      is_active_alert: true,
    })
    .select()
    .single();

  if (insErr) {
    // Handle concurrent unique index collision gracefully without duplicating
    if (insErr.code === '23505') {
      return {
        action: 'duplicate_prevented',
        threshold: LOW_STOCK_THRESHOLD,
        productId: cleanProductId,
        currentStock: stock,
      };
    }
    throw insErr;
  }

  return {
    action: 'created',
    threshold: LOW_STOCK_THRESHOLD,
    productId: cleanProductId,
    currentStock: stock,
    notification: formatNotificationRow(created),
  };
}
