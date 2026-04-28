import sqlite3 from "sqlite3"

const db = new sqlite3.Database("./erp.db")

export function getInvoices(callback) {

  db.all("SELECT * FROM invoices LIMIT 5", (err, rows) => {
    callback(rows)
  })

}