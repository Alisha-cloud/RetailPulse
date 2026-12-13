# RetailPulse – Retail Sales & Profitability Intelligence Dashboard

RetailPulse is a retail management and business intelligence platform that helps businesses monitor sales, manage products and inventory, track orders and returns, and analyze profitability.

## Features

- Dashboard with business overview and key metrics
- Order management
- Customer management
- Product catalogue and category management
- Inventory and stock movement tracking
- Sales analytics and performance charts
- Profitability analysis
- Return and refund management
- Business reports with CSV export
- Responsive desktop and mobile interface

## Tech Stack

**Frontend**
- React.js
- Vite
- Tailwind CSS
- Axios
- Recharts

**Backend**
- Python
- FastAPI
- SQLAlchemy
- PostgreSQL

## Project Structure

```text
RetailPulse/
├── backend/
│   └── app/
│       ├── api/
│       ├── core/
│       ├── schemas/
│       └── main.py
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── layouts/
│   │   ├── pages/
│   │   └── services/
│   └── index.html
│
└── README.md
```

## Installation & Setup

### 1. Clone the Repository

```bash
git clone <your-repository-url>
cd RetailPulse
```

### 2. Backend Setup

```bash
cd backend
python -m venv venv
```

Activate the virtual environment:

**Windows:**
```powershell
.\venv\Scripts\Activate.ps1
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Create a `.env` file and configure your PostgreSQL connection:

```env
DATABASE_URL=your_postgresql_connection_string
```

Start the backend:

```bash
uvicorn app.main:app --reload
```

Backend: `http://127.0.0.1:8000`

API Documentation: `http://127.0.0.1:8000/docs`

### 3. Frontend Setup

Open another terminal:

```bash
cd frontend
npm install
```

Create a `.env` file:

```env
VITE_API_BASE_URL=http://127.0.0.1:8000/api/v1
```

Start the frontend:

```bash
npm run dev
```

Frontend: `http://localhost:5173`

## Database

RetailPulse uses PostgreSQL for storing:

- Products and categories
- Customers
- Orders and order items
- Payments
- Inventory and stock movements
- Returns and refunds

Configure your database connection before starting the backend.

## Future Enhancements

- User authentication and role-based access
- Advanced sales forecasting
- Automated inventory alerts
- Advanced business reporting

---

**RetailPulse – Turning Retail Data into Business Insights.**
