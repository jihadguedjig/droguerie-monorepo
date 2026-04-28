-- Sample reporting queries (MySQL) for Droguerie CRM/POS
-- Adjust joins/filters (dates, companyId) for production dashboards.

-- Sales summary by day (validated only)
SELECT DATE(s.issuedAt) AS day,
       SUM(s.grandTotal) AS revenue_ttc,
       COUNT(*) AS documents
FROM Sale s
WHERE s.status = 'VALIDATED'
GROUP BY DATE(s.issuedAt)
ORDER BY day DESC
LIMIT 31;

-- Best-selling products (by base quantity implied from movements) — source of truth
SELECT p.sku,
       p.name,
       SUM(CASE WHEN sm.quantity < 0 THEN -sm.quantity ELSE 0 END) AS qty_out_base
FROM StockMovement sm
JOIN Product p ON p.id = sm.productId
WHERE sm.referenceType = 'SALE'
GROUP BY p.id, p.sku, p.name
ORDER BY qty_out_base DESC
LIMIT 25;

-- Stock valuation (FIFO-like snapshot using last unitCost on movements is a separate enhancement)
SELECT w.code AS warehouse,
       p.sku,
       p.name,
       s.quantity AS on_hand_base,
       p.costPrice AS default_cost,
       (s.quantity * p.costPrice) AS stock_value_default_cost
FROM Stock s
JOIN Product p ON p.id = s.productId
JOIN Warehouse w ON w.id = s.warehouseId
WHERE s.quantity <> 0
ORDER BY stock_value_default_cost DESC;

-- Client debt (mirror field — reconcile vs ledger periodically)
SELECT c.code,
       c.name,
       c.balance
FROM Client c
WHERE c.balance <> 0
ORDER BY c.balance DESC;

-- Supplier payables
SELECT s.code,
       s.name,
       s.balance
FROM Supplier s
WHERE s.balance <> 0
ORDER BY s.balance DESC;

-- Cash session summary
SELECT cs.id,
       cr.name AS register_name,
       cs.openedAt,
       cs.closedAt,
       cs.status,
       SUM(cm.amount) AS net_cash_movement
FROM CashSession cs
JOIN CashRegister cr ON cr.id = cs.cashRegisterId
LEFT JOIN CashMovement cm ON cm.cashSessionId = cs.id
GROUP BY cs.id, cr.name, cs.openedAt, cs.closedAt, cs.status
ORDER BY cs.openedAt DESC
LIMIT 50;

-- Cheques pipeline
SELECT ch.direction,
       ch.status,
       ch.number,
       ch.amount,
       ch.dueDate
FROM Cheque ch
ORDER BY ch.dueDate IS NULL, ch.dueDate ASC, ch.createdAt DESC;
