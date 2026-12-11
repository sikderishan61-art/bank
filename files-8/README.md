# SpendWise — Smart Expense Tracker

A fast, private personal-finance dashboard. Track income and expenses, see where your money goes, and export monthly reports. Everything runs in your browser: no backend, no account, no paid API.

## Features
- Dashboard: total balance, income, expenses, this month's savings and savings rate
- Add, edit and delete income and expenses with categories, dates and descriptions
- Charts: income vs expenses, spending by category, monthly savings trend
- Transactions: search, filter by type/category/date range, sort by date or amount
- Monthly reports with highest spending category and CSV export
- Light and dark themes, responsive sidebar, currency selector
- Input validation, demo data, JSON backup and restore
- Data stays in your browser's LocalStorage

## Screenshots
Add your own images to `assets/` and link them here:

| Dashboard | Transactions |
|---|---|
| `assets/dashboard.png` | `assets/transactions.png` |

## Technologies
HTML5, CSS3, vanilla JavaScript, [Chart.js](https://www.chartjs.org/) (loaded from jsDelivr), LocalStorage.

## Installation
1. Download or clone this repository.
2. Open `index.html` in a modern browser. No build step is needed.
3. Optional: for fully offline use, download `chart.umd.min.js` into `assets/` and point the `<script>` tag in `index.html` at it.

## Project structure
```
SpendWise/
├── index.html
├── css/style.css
├── js/
│   ├── storage.js        LocalStorage + backup parsing
│   ├── transactions.js   validation, CRUD, query, demo data
│   ├── analytics.js      totals, reports, CSV, charts
│   └── app.js            UI wiring
├── assets/
├── README.md
└── LICENSE
```

## Future improvements
- Budgets and spending limits per category
- Recurring transactions
- Multi-currency conversion
- Installable PWA with full offline support
- Custom categories

## License
MIT — see [LICENSE](LICENSE).
