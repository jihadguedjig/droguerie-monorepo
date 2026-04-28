<?php
declare(strict_types=1);

ini_set('display_errors', '0');
ini_set('html_errors', '0');

/**
 * TCPDF JSON -> PDF endpoint for cross-domain frontend calls.
 *
 * Expected request (POST JSON):
 * {
 *   "template": "sale-document|purchase-document|formal-invoice|erp-overview|raw-html",
 *   "filename": "my-file-name",
 *   "pageFormat": "A4|A5|a4|a5",
 *   "payload": { ... }
 * }
 */

header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');
header('Vary: Origin');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    jsonError(405, 'Method not allowed. Use POST.');
}

$tcpdfPath = __DIR__ . '/tcpdf/tcpdf.php';
if (!file_exists($tcpdfPath)) {
    jsonError(500, 'TCPDF library not found. Put tcpdf.php at: ' . $tcpdfPath);
}
include_once $tcpdfPath;

class FormalInvoicePdf extends TCPDF
{
    /** @var array<string, string> */
    public array $headerData = [];
    public string $footerLine = '';
    public int $currentPageNo = 1;
    public int $totalPages = 1;

    public function Header(): void
    {
        $pageW = $this->getPageWidth();
        $logo = $this->headerData['logo'] ?? '';
        $company = $this->headerData['company'] ?? '';
        $address = $this->headerData['address'] ?? '';
        $docNo = $this->headerData['documentNumber'] ?? '';
        $date = $this->headerData['issuedAt'] ?? '';

        $logoW = 22;
        $leftX = 12;
        $rightX = $pageW - 12 - $logoW;
        $logoY = 8;

        if ($logo !== '') {
            try {
                $this->Image($logo, $leftX, $logoY, $logoW, 0, '', '', 'T', false, 300, '', false, false, 0, false, false, false);
                $this->Image($logo, $rightX, $logoY, $logoW, 0, '', '', 'T', false, 300, '', false, false, 0, false, false, false);
            } catch (Throwable $e) {
                // ignore bad logo source
            }
        }

        $this->SetY(10);
        $this->SetFont('helvetica', 'B', 13);
        $this->Cell(0, 6, $company, 0, 1, 'C');
        if ($address !== '') {
            $this->SetFont('helvetica', '', 8.5);
            $this->Cell(0, 5, preg_replace("/\r?\n/", ' | ', $address) ?? $address, 0, 1, 'C');
        }
        $this->SetFont('helvetica', 'B', 14);
        $this->Cell(0, 6, 'FACTURE', 0, 1, 'C');
        $this->SetFont('helvetica', '', 9);
        $meta = trim(($docNo !== '' ? ('N° ' . $docNo) : '') . '    Date: ' . $date);
        $this->Cell(0, 5, $meta, 0, 1, 'C');
        $this->Line(12, 34, $pageW - 12, 34);
    }

    public function Footer(): void
    {
        $pageW = $this->getPageWidth();
        $this->SetY(-22);
        $this->Line(12, $this->GetY(), $pageW - 12, $this->GetY());
        $this->SetY(-20);
        $this->SetFont('helvetica', 'B', 8);
        $this->Cell(0, 4, 'Merci pour votre confiance', 0, 1, 'C');
        $this->SetFont('helvetica', '', 7.6);
        if ($this->footerLine !== '') {
            $this->MultiCell(0, 3.5, $this->footerLine, 0, 'C');
        }
        $this->SetY(-8);
        $this->SetFont('helvetica', '', 8);
        $this->Cell(0, 4, $this->currentPageNo . '/' . $this->totalPages, 0, 0, 'R');
    }
}

$raw = file_get_contents('php://input');
if ($raw === false || trim($raw) === '') {
    jsonError(400, 'Empty JSON body.');
}

$request = json_decode($raw, true);
if (!is_array($request)) {
    jsonError(400, 'Invalid JSON body.');
}

$template = strtolower((string)($request['template'] ?? ''));
$payload = is_array($request['payload'] ?? null) ? $request['payload'] : [];
$filename = sanitizeFilename((string)($request['filename'] ?? 'document'));
$pageFormatRaw = strtoupper(trim((string)($request['pageFormat'] ?? 'A4')));
$pageFormat = ($pageFormatRaw === 'A5') ? 'A5' : 'A4';

try {
    $html = '';
    $binary = '';
    switch ($template) {
        case 'sale-document':
            $html = buildSaleDocumentHtml($payload);
            break;
        case 'purchase-document':
            $html = buildPurchaseDocumentHtml($payload);
            break;
        case 'formal-invoice':
            $binary = renderFormalInvoicePdfBinary($payload, $pageFormat, $filename);
            break;
        case 'erp-overview':
            $html = buildErpOverviewHtml($payload);
            break;
        case 'raw-html':
            $html = (string)($payload['html'] ?? '');
            if (trim($html) === '') {
                throw new RuntimeException('payload.html is required for raw-html template.');
            }
            break;
        default:
            throw new RuntimeException('Unsupported template: ' . $template);
    }

    if ($binary === '') {
        $pdf = new TCPDF(PDF_PAGE_ORIENTATION, PDF_UNIT, $pageFormat, true, 'UTF-8', false);
        $pdf->SetCreator('DREGURIE PDF Service');
        $pdf->SetAuthor('DREGURIE');
        $pdf->SetTitle($filename);
        $pdf->SetSubject('Generated document');
        $pdf->SetMargins(10, 10, 10);
        $pdf->SetAutoPageBreak(true, 10);
        $pdf->setPrintHeader(false);
        $pdf->setPrintFooter(false);
        $pdf->SetFont('helvetica', '', 10);
        $pdf->AddPage();
        $pdf->writeHTML($html, true, false, true, false, '');
        $binary = $pdf->Output('', 'S');
    }

    // Prevent BOM/notices/whitespace from corrupting PDF bytes.
    while (ob_get_level() > 0) {
        ob_end_clean();
    }

    header('Content-Type: application/pdf');
    header('Content-Disposition: attachment; filename="' . $filename . '.pdf"');
    header('Content-Length: ' . strlen($binary));
    echo $binary;
    exit;
} catch (Throwable $e) {
    jsonError(400, $e->getMessage());
}

function jsonError(int $status, string $message): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['message' => $message], JSON_UNESCAPED_UNICODE);
    exit;
}

function esc(string $s): string
{
    return htmlspecialchars($s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function asString($value): string
{
    if ($value === null) {
        return '';
    }
    if (is_scalar($value)) {
        return (string)$value;
    }
    return json_encode($value, JSON_UNESCAPED_UNICODE) ?: '';
}

function sanitizeFilename(string $name): string
{
    $s = preg_replace('/[^a-zA-Z0-9\-\_\.]+/', '_', trim($name)) ?? 'document';
    $s = trim($s, '._');
    if ($s === '') {
        return 'document';
    }
    return substr($s, 0, 120);
}

function tableStyles(): string
{
    return '<style>
        body { font-family: dejavusans, sans-serif; font-size: 10pt; color: #111; }
        h1 { font-size: 14pt; margin: 0 0 8px 0; }
        .muted { color: #555; font-size: 9pt; margin-bottom: 4px; }
        table { width: 100%; border-collapse: collapse; margin-top: 10px; }
        th, td { border: 1px solid #cccccc; padding: 6px; text-align: left; }
        th { background-color: #f5f5f5; }
        .num { text-align: right; }
        .tot { margin-top: 10px; text-align: right; font-weight: bold; }
    </style>';
}

function buildSaleDocumentHtml(array $p): string
{
    $documentNumber = asString($p['documentNumber'] ?? null);
    $status = asString($p['status'] ?? '');
    $issuedAt = asString($p['issuedAt'] ?? '');
    $documentType = asString($p['documentType'] ?? '');
    $grandTotal = asString($p['grandTotal'] ?? '');
    $client = is_array($p['client'] ?? null) ? $p['client'] : [];
    $warehouse = is_array($p['warehouse'] ?? null) ? $p['warehouse'] : [];
    $items = is_array($p['items'] ?? null) ? $p['items'] : [];
    $payments = is_array($p['payments'] ?? null) ? $p['payments'] : [];

    $title = $documentNumber !== '' ? 'Document ' . esc($documentNumber) : 'Vente';
    $rows = '';
    foreach ($items as $it) {
        if (!is_array($it)) {
            continue;
        }
        $product = is_array($it['product'] ?? null) ? $it['product'] : [];
        $rows .= '<tr>'
            . '<td>' . esc(asString($product['sku'] ?? '')) . '</td>'
            . '<td>' . esc(asString($product['name'] ?? '')) . '</td>'
            . '<td class="num">' . esc(asString($it['quantity'] ?? '')) . '</td>'
            . '<td class="num">' . esc(asString($it['unitPrice'] ?? '')) . '</td>'
            . '<td class="num">' . esc(asString($it['lineTotal'] ?? '')) . '</td>'
            . '</tr>';
    }

    $payHtml = '';
    if (!empty($payments)) {
        $payRows = '';
        foreach ($payments as $pay) {
            if (!is_array($pay)) {
                continue;
            }
            $payRows .= '<tr>'
                . '<td colspan="4">' . esc(asString($pay['method'] ?? '')) . '</td>'
                . '<td class="num">' . esc(asString($pay['amount'] ?? '')) . '</td>'
                . '</tr>';
        }
        $payHtml = '<table><tbody>' . $payRows . '</tbody></table>';
    }

    return '<!doctype html><html><head><meta charset="utf-8">' . tableStyles() . '</head><body>'
        . '<h1>' . $title . '</h1>'
        . '<div class="muted">Type: ' . esc($documentType) . ' · Statut: ' . esc($status) . ' · ' . esc($issuedAt) . '</div>'
        . '<div class="muted">Client: ' . esc(asString($client['code'] ?? '')) . ' - ' . esc(asString($client['name'] ?? '')) . '</div>'
        . '<div class="muted">Entrepot: ' . esc(asString($warehouse['code'] ?? '')) . ' - ' . esc(asString($warehouse['name'] ?? '')) . '</div>'
        . '<table><thead><tr><th>SKU</th><th>Article</th><th class="num">Qte</th><th class="num">P.U.</th><th class="num">Ligne</th></tr></thead>'
        . '<tbody>' . $rows . '</tbody></table>'
        . $payHtml
        . '<div class="tot">Total TTC: ' . esc($grandTotal) . '</div>'
        . '</body></html>';
}

function buildPurchaseDocumentHtml(array $p): string
{
    $documentNumber = asString($p['documentNumber'] ?? null);
    $status = asString($p['status'] ?? '');
    $orderedAt = asString($p['orderedAt'] ?? '');
    $grandTotal = asString($p['grandTotal'] ?? '');
    $supplier = is_array($p['supplier'] ?? null) ? $p['supplier'] : [];
    $warehouse = is_array($p['warehouse'] ?? null) ? $p['warehouse'] : [];
    $items = is_array($p['items'] ?? null) ? $p['items'] : [];

    $title = $documentNumber !== '' ? 'Bon d\'achat ' . esc($documentNumber) : 'Achat';
    $rows = '';
    foreach ($items as $it) {
        if (!is_array($it)) {
            continue;
        }
        $product = is_array($it['product'] ?? null) ? $it['product'] : [];
        $rows .= '<tr>'
            . '<td>' . esc(asString($product['sku'] ?? '')) . '</td>'
            . '<td>' . esc(asString($product['name'] ?? '')) . '</td>'
            . '<td class="num">' . esc(asString($it['quantity'] ?? '')) . '</td>'
            . '<td class="num">' . esc(asString($it['unitCost'] ?? '')) . '</td>'
            . '<td class="num">' . esc(asString($it['lineTotal'] ?? '')) . '</td>'
            . '</tr>';
    }

    return '<!doctype html><html><head><meta charset="utf-8">' . tableStyles() . '</head><body>'
        . '<h1>' . $title . '</h1>'
        . '<div class="muted">Statut: ' . esc($status) . ' · ' . esc($orderedAt) . '</div>'
        . '<div class="muted">Fournisseur: ' . esc(asString($supplier['code'] ?? '')) . ' - ' . esc(asString($supplier['name'] ?? '')) . '</div>'
        . '<div class="muted">Entrepot: ' . esc(asString($warehouse['code'] ?? '')) . ' - ' . esc(asString($warehouse['name'] ?? '')) . '</div>'
        . '<table><thead><tr><th>SKU</th><th>Article</th><th class="num">Qte</th><th class="num">Cout</th><th class="num">Ligne</th></tr></thead>'
        . '<tbody>' . $rows . '</tbody></table>'
        . '<div class="tot">Total TTC: ' . esc($grandTotal) . '</div>'
        . '</body></html>';
}

function buildFormalInvoiceHtml(array $p): string
{
    $documentNumber = asString($p['documentNumber'] ?? '');
    $issuedAt = asString($p['issuedAt'] ?? '');
    $company = is_array($p['company'] ?? null) ? $p['company'] : [];
    $client = is_array($p['client'] ?? null) ? $p['client'] : [];
    $lines = is_array($p['lines'] ?? null) ? $p['lines'] : [];
    $subtotalHt = asString($p['subtotalHt'] ?? '');
    $taxTotal = asString($p['taxTotal'] ?? '');
    $grandTotalTtc = asString($p['grandTotalTtc'] ?? '');
    $notes = asString($p['notes'] ?? '');
    $companyName = trim(asString($company['legalName'] ?? '')) !== '' ? asString($company['legalName']) : asString($company['name'] ?? '');
    $companyAddress = asString($company['address'] ?? '');
    $companyPhone = asString($company['phone'] ?? '');
    $companyWebsite = asString($company['website'] ?? '');
    $companyTaxId = asString($company['taxId'] ?? '');
    $companyRc = asString($company['rc'] ?? '');
    $companyIf = asString($company['fiscalIf'] ?? '');
    $companyPatent = asString($company['patent'] ?? '');
    $companyLogoUrl = trim(asString($company['logoUrl'] ?? ''));
    $clientName = asString($client['name'] ?? '');
    $clientCode = asString($client['code'] ?? '');
    $clientAddress = asString($client['address'] ?? '');
    $clientIce = asString($client['ice'] ?? '');

    $title = $documentNumber !== '' ? 'Facture ' . esc($documentNumber) : 'Facture';
    $rows = '';
    foreach ($lines as $ln) {
        if (!is_array($ln)) {
            continue;
        }
        $rows .= '<tr>'
            . '<td>' . esc(asString($ln['sku'] ?? '')) . '</td>'
            . '<td>' . esc(asString($ln['label'] ?? '')) . '</td>'
            . '<td class="num">' . esc(asString($ln['quantity'] ?? '')) . '</td>'
            . '<td class="num">' . esc(asString($ln['unitPriceHt'] ?? '')) . '</td>'
            . '<td class="num">' . esc(asString($ln['discount'] ?? '')) . '</td>'
            . '<td class="num">' . esc(asString($ln['taxRate'] ?? '')) . '%</td>'
            . '<td class="num">' . esc(asString($ln['lineHt'] ?? '')) . '</td>'
            . '<td class="num">' . esc(asString($ln['lineTax'] ?? '')) . '</td>'
            . '<td class="num">' . esc(asString($ln['lineTtc'] ?? '')) . '</td>'
            . '</tr>';
    }

    $logoHtml = $companyLogoUrl !== ''
        ? '<img src="' . esc($companyLogoUrl) . '" style="max-height:56px; max-width:120px;" />'
        : '';
    $companyMeta = [];
    if ($companyTaxId !== '') {
        $companyMeta[] = 'ICE: ' . esc($companyTaxId);
    }
    if ($companyRc !== '') {
        $companyMeta[] = 'RC: ' . esc($companyRc);
    }
    if ($companyIf !== '') {
        $companyMeta[] = 'IF: ' . esc($companyIf);
    }
    if ($companyPatent !== '') {
        $companyMeta[] = 'Patente: ' . esc($companyPatent);
    }
    if ($companyPhone !== '') {
        $companyMeta[] = 'Tel: ' . esc($companyPhone);
    }
    if ($companyWebsite !== '') {
        $companyMeta[] = esc($companyWebsite);
    }
    $footerInfo = implode(' | ', $companyMeta);

    $clientLines = '<div><strong>' . esc($clientName) . '</strong>'
        . ($clientCode !== '' ? ' <span style="color:#555;">(' . esc($clientCode) . ')</span>' : '')
        . '</div>'
        . ($clientAddress !== '' ? '<div style="margin-top:2px;">' . nl2br(esc($clientAddress)) . '</div>' : '')
        . ($clientIce !== '' ? '<div style="margin-top:2px;">ICE: ' . esc($clientIce) . '</div>' : '');

    return '<!doctype html><html><head><meta charset="utf-8"/>'
        . '<style>
            body { font-family: dejavusans, sans-serif; font-size: 9.6pt; color: #111; }
            .small { font-size: 8.2pt; color: #555; }
            .title { font-size: 16pt; font-weight: bold; text-transform: uppercase; letter-spacing: .4px; }
            .section-title { font-size: 11pt; font-weight: bold; margin: 8px 0 4px; }

            table.hdr { width: 100%; border-collapse: collapse; margin-bottom: 7px; }
            table.hdr td { vertical-align: top; }
            .hdr-main { border-bottom: 1.5px solid #000; padding-bottom: 6px; }
            .company-name { font-size: 12pt; font-weight: bold; line-height: 1.2; text-align: center; }
            .logo-box { text-align: center; }
            .logo-box img { max-height: 58px; max-width: 110px; }

            .client-box { margin: 8px 0 8px; }
            .client-box .label {
              font-size: 8.2pt;
              text-transform: uppercase;
              font-weight: bold;
              margin-bottom: 2px;
            }

            table.items { width: 100%; border-collapse: collapse; margin-top: 6px; border: 1px solid #000; }
            table.items th, table.items td { border: 1px solid #000; padding: 5px 4px; }
            table.items th {
              background-color: #efefef;
              color: #111;
              font-size: 8pt;
              font-weight: bold;
              text-transform: uppercase;
              text-align: center;
            }
            .num { text-align: right; }

            table.total {
              width: 46%;
              margin-left: auto;
              margin-top: 10px;
              border-collapse: collapse;
            }
            table.total td { border: 1px solid #000; padding: 5px 6px; }
            table.total td.lbl { font-weight: bold; background-color: #f7f7f7; }

            .notes { margin-top: 8px; font-size: 8.7pt; color: #333; }
            .footer {
              margin-top: 14px;
              border-top: 1px solid #000;
              padding-top: 5px;
              font-size: 8pt;
              color: #333;
              text-align: center;
              line-height: 1.35;
            }
            .footer-thanks { font-weight: bold; margin-bottom: 2px; }
          </style></head><body>'
        . '<table class="hdr hdr-main" cellpadding="0" cellspacing="0"><tr>'
        . '<td width="18%" class="logo-box">' . $logoHtml . '</td>'
        . '<td width="64%">'
        . '<div class="company-name">' . esc($companyName) . '</div>'
        . ($companyAddress !== '' ? '<div class="small" style="text-align:center;margin-top:2px;">' . nl2br(esc($companyAddress)) . '</div>' : '')
        . '</td>'
        . '<td width="18%" class="logo-box">' . $logoHtml . '</td>'
        . '</tr></table>'
        . '<div style="text-align:center;margin:2px 0 8px;">'
        . '<span class="title">Facture</span>'
        . ($documentNumber !== '' ? '<div class="small">N° ' . esc($documentNumber) . '</div>' : '')
        . '<div class="small">Date: ' . esc($issuedAt) . '</div>'
        . '</div>'
        . '<div class="section-title">Renseignements concernant le client</div>'
        . '<div class="client-box">' . $clientLines . '</div>'
        . '<div class="section-title">Lignes de facturation</div>'
        . '<table class="items"><thead><tr>'
        . '<th width="12%">SKU</th><th width="26%">Designation</th><th width="8%">Qte</th>'
        . '<th width="12%">Prix U HT</th><th width="8%">Rem.</th><th width="8%">TVA %</th>'
        . '<th width="12%">Montant HT</th><th width="7%">TVA</th><th width="7%">TTC</th>'
        . '</tr></thead><tbody>' . $rows . '</tbody></table>'
        . '<table class="total">'
        . '<tr><td class="lbl">Montant total HT</td><td class="num">' . esc($subtotalHt) . '</td></tr>'
        . '<tr><td class="lbl">Montant TVA</td><td class="num">' . esc($taxTotal) . '</td></tr>'
        . '<tr><td class="lbl">Montant total TTC</td><td class="num"><strong>' . esc($grandTotalTtc) . '</strong></td></tr>'
        . '</table>'
        . ($notes !== '' ? '<div class="notes"><strong>Notes:</strong> ' . esc($notes) . '</div>' : '')
        . '<div class="footer">'
        . '<div class="footer-thanks">' . esc($companyName) . ' vous remercie pour votre confiance</div>'
        . ($footerInfo !== '' ? '<div>' . $footerInfo . '</div>' : '')
        . '</div>'
        . '</body></html>';
}

/**
 * Formal invoice renderer with fixed header/footer on each page.
 */
function renderFormalInvoicePdfBinary(array $p, string $pageFormat, string $filename): string
{
    $company = is_array($p['company'] ?? null) ? $p['company'] : [];
    $client = is_array($p['client'] ?? null) ? $p['client'] : [];
    $lines = is_array($p['lines'] ?? null) ? $p['lines'] : [];

    $companyName = trim(asString($company['legalName'] ?? '')) !== '' ? asString($company['legalName']) : asString($company['name'] ?? '');
    $companyAddress = asString($company['address'] ?? '');
    $companyLogo = trim(asString($company['logoUrl'] ?? ''));
    $documentNumber = asString($p['documentNumber'] ?? '');
    $issuedAt = asString($p['issuedAt'] ?? '');

    $footerParts = [];
    if (asString($company['taxId'] ?? '') !== '') $footerParts[] = 'ICE: ' . asString($company['taxId']);
    if (asString($company['rc'] ?? '') !== '') $footerParts[] = 'RC: ' . asString($company['rc']);
    if (asString($company['fiscalIf'] ?? '') !== '') $footerParts[] = 'IF: ' . asString($company['fiscalIf']);
    if (asString($company['patent'] ?? '') !== '') $footerParts[] = 'Patente: ' . asString($company['patent']);
    if (asString($company['phone'] ?? '') !== '') $footerParts[] = 'Tel: ' . asString($company['phone']);
    if (asString($company['website'] ?? '') !== '') $footerParts[] = asString($company['website']);
    $footerLine = implode(' | ', $footerParts);

    $rowsPerPage = $pageFormat === 'A5' ? 12 : 18;
    $chunks = array_chunk($lines, $rowsPerPage);
    if (count($chunks) === 0) {
        $chunks = [[]];
    }
    $totalPages = count($chunks);

    $pdf = new FormalInvoicePdf('P', PDF_UNIT, $pageFormat, true, 'UTF-8', false);
    $pdf->SetCreator('DREGURIE PDF Service');
    $pdf->SetAuthor('DREGURIE');
    $pdf->SetTitle($filename);
    $pdf->SetSubject('Facture');
    $pdf->SetMargins(12, 38, 12);
    $pdf->SetAutoPageBreak(true, 24);
    $pdf->SetFont('helvetica', '', 9.5);
    $pdf->headerData = [
        'logo' => $companyLogo,
        'company' => $companyName,
        'address' => $companyAddress,
        'documentNumber' => $documentNumber,
        'issuedAt' => $issuedAt,
    ];
    $pdf->footerLine = $footerLine;
    $pdf->totalPages = $totalPages;

    foreach ($chunks as $idx => $pageLines) {
        $pdf->currentPageNo = $idx + 1;
        $pdf->AddPage();

        $clientName = asString($client['name'] ?? '');
        $clientCode = asString($client['code'] ?? '');
        $clientAddress = asString($client['address'] ?? '');
        $clientIce = asString($client['ice'] ?? '');
        $clientHtml = '<div style="font-size:8pt;color:#666;text-transform:uppercase;font-weight:bold;">Client</div>'
            . '<div><strong>' . esc($clientName) . '</strong>'
            . ($clientCode !== '' ? ' <span style="color:#666;">(' . esc($clientCode) . ')</span>' : '')
            . '</div>'
            . ($clientAddress !== '' ? '<div style="color:#444;">' . nl2br(esc($clientAddress)) . '</div>' : '')
            . ($clientIce !== '' ? '<div style="color:#444;">ICE: ' . esc($clientIce) . '</div>' : '');

        $rows = '';
        foreach ($pageLines as $ln) {
            if (!is_array($ln)) continue;
            $rows .= '<tr>'
                . '<td width="12%">' . esc(asString($ln['sku'] ?? '')) . '</td>'
                . '<td width="26%">' . esc(asString($ln['label'] ?? '')) . '</td>'
                . '<td width="8%" align="right">' . esc(asString($ln['quantity'] ?? '')) . '</td>'
                . '<td width="12%" align="right">' . esc(asString($ln['unitPriceHt'] ?? '')) . '</td>'
                . '<td width="8%" align="right">' . esc(asString($ln['discount'] ?? '')) . '</td>'
                . '<td width="8%" align="right">' . esc(asString($ln['taxRate'] ?? '')) . '%</td>'
                . '<td width="12%" align="right">' . esc(asString($ln['lineHt'] ?? '')) . '</td>'
                . '<td width="7%" align="right">' . esc(asString($ln['lineTax'] ?? '')) . '</td>'
                . '<td width="7%" align="right">' . esc(asString($ln['lineTtc'] ?? '')) . '</td>'
                . '</tr>';
        }

        $table = '<table border="1" cellpadding="4" cellspacing="0">'
            . '<thead><tr style="font-weight:bold;background-color:#efefef;">'
            . '<th width="12%">SKU</th><th width="26%">Designation</th><th width="8%">Qte</th>'
            . '<th width="12%">Prix U HT</th><th width="8%">Rem.</th><th width="8%">TVA %</th>'
            . '<th width="12%">Montant HT</th><th width="7%">TVA</th><th width="7%">TTC</th>'
            . '</tr></thead><tbody>' . $rows . '</tbody></table>';

        $html = '<div style="font-family:helvetica;font-size:9.5pt;">'
            . $clientHtml
            . '<div style="height:6px;"></div>'
            . $table;

        if ($idx === $totalPages - 1) {
            $subtotalHt = esc(asString($p['subtotalHt'] ?? ''));
            $taxTotal = esc(asString($p['taxTotal'] ?? ''));
            $grandTotalTtc = esc(asString($p['grandTotalTtc'] ?? ''));
            $notes = trim(asString($p['notes'] ?? ''));
            $html .= '<table cellpadding="4" cellspacing="0" border="1" style="width:46%;margin-left:auto;margin-top:8px;">'
                . '<tr><td width="62%"><strong>Montant total HT</strong></td><td width="38%" align="right">' . $subtotalHt . '</td></tr>'
                . '<tr><td><strong>Montant TVA</strong></td><td align="right">' . $taxTotal . '</td></tr>'
                . '<tr><td><strong>Montant total TTC</strong></td><td align="right"><strong>' . $grandTotalTtc . '</strong></td></tr>'
                . '</table>';
            if ($notes !== '') {
                $html .= '<div style="margin-top:6px;font-size:8.6pt;"><strong>Notes:</strong> ' . esc($notes) . '</div>';
            }
        }

        $html .= '</div>';
        $pdf->writeHTML($html, true, false, true, false, '');
    }

    return $pdf->Output('', 'S');
}

function buildErpOverviewHtml(array $p): string
{
    $rows = is_array($p['rows'] ?? null) ? $p['rows'] : [];
    $body = '';
    foreach ($rows as $row) {
        if (!is_array($row)) {
            continue;
        }
        $body .= '<tr>'
            . '<td>' . esc(asString($row['label'] ?? '')) . '</td>'
            . '<td class="num">' . esc(asString($row['value'] ?? '')) . '</td>'
            . '</tr>';
    }

    return '<!doctype html><html><head><meta charset="utf-8">' . tableStyles() . '</head><body>'
        . '<h1>Rapport - Synthese ERP</h1>'
        . '<table><thead><tr><th>Indicateur</th><th class="num">Valeur</th></tr></thead>'
        . '<tbody>' . $body . '</tbody></table>'
        . '</body></html>';
}
