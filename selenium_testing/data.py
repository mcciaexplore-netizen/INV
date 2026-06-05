# Mock data from ManualTestingSOP.md Phase 1

BASE_URL = "http://localhost:5173"
API_BASE  = "http://localhost:8000/api"

# ── Users ────────────────────────────────────────────────────────────────────

OWNER = {
    "name":     "Rajiv Krishnamurthy Venkataraman",
    "email":    "owner@example.com",
    "mobile":   "9823456789",
    "role":     "Owner",
    "password": "admin123",
}

SUPERVISOR = {
    "name":     "Dattopant Bhikaji Nimbalkar-Patil",
    "email":    "d.nimbalkarpatil@shrigajanan.in",
    "mobile":   "9876012345",
    "role":     "Supervisor",
    "password": "Supervisor@9876",
}

STAFF = {
    "name":     "Sk. Wasim Akbar",
    "email":    "sk.wasim.akbar@shrigajanan.in",
    "mobile":   "9765432100",
    "role":     "Staff",
    "password": "Staff@4321",
}

# ── Invalid login credentials ─────────────────────────────────────────────────

INVALID_LOGINS = [
    {"email": "nobody@fakeco.com",    "password": "anything",       "label": "wrong email"},
    {"email": OWNER["email"],          "password": "wrongpass99",    "label": "wrong password"},
    {"email": OWNER["email"],          "password": "",               "label": "blank password"},
    {"email": OWNER["email"],          "password": "' OR '1'='1",   "label": "sql injection"},
]

# ── Suppliers ─────────────────────────────────────────────────────────────────

SUPPLIER_1 = {
    "name":           "Mahalaxmi Ispat & Alloys Pvt. Ltd. (Formerly Shri Ram Steel Udyog)",
    "contact_person": "Chandrakant Marotrao Bhosale",
    "phone":          "9823100001",
    "email":          "chandrakant@mahalaxmiispat.com",
    "gstin":          "27AACCS4567K1ZP",
    "address":        "Shed No. 14-B, MIDC Industrial Area Phase-II, Bhosari, Pune – 411 026 (Near Bhosari Police Station, Opp. D-Mart Warehouse Gate)",
}

SUPPLIER_2 = {
    "name":           "JSW Steel Coated Products Limited — Pune Dist. Centre",
    "contact_person": "Ashwin K. Iyer",
    "phone":          "9912345678",
    "email":          "ashwin.iyer@jswpune.co.in",
    "gstin":          "27AABCJ8901M1ZW",
    "address":        "Plot No. 7, Gat No. 42/A, Near Urse Phata, Pune–Mumbai Highway NH-48, Maval Taluka, Pune District – 410 506, Maharashtra",
}

SUPPLIER_3 = {
    "name":           "Nirmaan Building Materials & Hardware Traders",
    "contact_person": "Ranjeet Singh Chhabra",
    "phone":          "9011234567",
    "email":          "nirmaan.traders@gmail.com",
    "gstin":          "27AACCN2345G1ZT",
    "address":        "Gala No. 21 & 22, Dattaguru Co-op. Hsg. Society (CHS), Old Pune–Mumbai Road, Pimpri-Chinchwad, Pune – 411 018",
}

SUPPLIERS = [SUPPLIER_1, SUPPLIER_2, SUPPLIER_3]

# ── Inventory Items ───────────────────────────────────────────────────────────

ITEM_TMT = {
    "name":          "TMT Steel Bars 12mm Fe-500D Grade IS:1786",
    "code":          "RM-TMT-12",
    "category":      "Raw Material",
    "unit":          "kg",
    "reorder_level": "5000",
}

ITEM_CEMENT = {
    "name":          "53 Grade OPC Cement — Ultratech/ACC (50kg Bags)",
    "code":          "RM-CEM-53",
    "category":      "Raw Material",
    "unit":          "bags",
    "reorder_level": "500",
}

ITEM_AAC = {
    "name":          "AAC Lightweight Blocks 600×200×100mm (Autoclaved)",
    "code":          "RM-AAC-01",
    "category":      "Raw Material",
    "unit":          "pieces",
    "reorder_level": "1000",
}

ITEM_PPC = {
    "name":          "Portland Pozzolana Cement (PPC) Blended Bulk",
    "code":          "FG-PPC-01",
    "category":      "Finished Good",
    "unit":          "MT",
    "reorder_level": "5",
}

ITEM_MSAND = {
    "name":          "M-Sand (Manufactured Sand) IS 383 Zone-II Fine",
    "code":          "RM-SND-M2",
    "category":      "Raw Material",
    "unit":          "CFT",
    "reorder_level": "2000",
}

ITEMS = [ITEM_TMT, ITEM_CEMENT, ITEM_AAC, ITEM_PPC, ITEM_MSAND]

# ── Stock-in starting balances (excluding AAC — intentionally zero) ────────────

STOCK_IN_ENTRIES = [
    {"item": ITEM_TMT["name"],    "qty": "50000",  "supplier": SUPPLIER_1["name"], "challan": "CH/2024/MIDC/BHOSARI/TMT-12/LOT-003-B"},
    {"item": ITEM_CEMENT["name"], "qty": "2000",   "supplier": SUPPLIER_3["name"], "challan": "CH-2024-CEM-001"},
    {"item": ITEM_PPC["name"],    "qty": "12.5",   "supplier": SUPPLIER_3["name"], "challan": "CH-2024-PPC-001"},
    {"item": ITEM_MSAND["name"],  "qty": "15000",  "supplier": SUPPLIER_2["name"], "challan": "CH-2024-SND-001"},
]

# ── Invalid quantity values ───────────────────────────────────────────────────

INVALID_QUANTITIES = [
    ("abc",        "letters in quantity field"),
    ("-50",        "negative quantity"),
    ("0",          "zero quantity"),
    ("999999999",  "overflow quantity"),
    ("12.999999",  "many decimal places"),
]

# ── Requisitions ──────────────────────────────────────────────────────────────

REQUISITION_TMT = {
    "item": ITEM_TMT["name"],
    "qty":  "1200",
    "note": "Required for foundation pour of Block-C by Thursday. Site engineer has confirmed delay if not issued by 3 PM.",
}

REQUISITION_CEMENT_OVERDRAW = {
    "item": ITEM_CEMENT["name"],
    "qty":  "9999",
}

REQUISITION_AAC_ZERO_STOCK = {
    "item": ITEM_AAC["name"],
    "qty":  "500",
}
