# Entity-Relationship Diagram (ERD) — CityCare Hospital Management System

## Mermaid ER Diagram

```mermaid
erDiagram
    ROLES ||--o{ USERS : "assigns"
    USERS ||--o| DOCTORS : "links_account"
    USERS ||--o| STAFF : "links_account"
    USERS ||--o{ APPOINTMENTS : "books"
    USERS ||--o{ INVENTORY_TRANSACTIONS : "performs"
    USERS ||--o{ BILLS : "generates"
    USERS ||--o{ PAYMENTS : "receives"
    USERS ||--o{ AUDIT_LOGS : "triggers"

    DEPARTMENTS ||--o{ DOCTORS : "employs"
    DEPARTMENTS ||--o{ STAFF : "assigns"

    PATIENTS ||--o{ APPOINTMENTS : "schedules"
    DOCTORS ||--o{ APPOINTMENTS : "attends"

    PATIENTS ||--o{ MEDICAL_RECORDS : "owns"
    DOCTORS ||--o{ MEDICAL_RECORDS : "authors"
    APPOINTMENTS ||--o| MEDICAL_RECORDS : "documents"

    PATIENTS ||--o{ PRESCRIPTIONS : "receives"
    DOCTORS ||--o{ PRESCRIPTIONS : "prescribes"
    MEDICAL_RECORDS ||--o{ PRESCRIPTIONS : "includes"

    PRESCRIPTIONS ||--o{ PRESCRIPTION_ITEMS : "contains"
    MEDICINES ||--o{ PRESCRIPTION_ITEMS : "referenced_in"

    MEDICINES ||--o{ INVENTORY_TRANSACTIONS : "tracks"
    PRESCRIPTIONS ||--o{ INVENTORY_TRANSACTIONS : "dispenses"

    PATIENTS ||--o{ BILLS : "billed_to"
    APPOINTMENTS ||--o{ BILLS : "generates_bill"
    BILLS ||--o{ BILL_ITEMS : "itemizes"
    BILLS ||--o{ PAYMENTS : "settled_by"

    ROLES {
        int role_id PK
        varchar role_name UK
        text description
    }
    USERS {
        int user_id PK
        varchar username UK
        varchar email UK
        varchar password_hash
        varchar full_name
        int role_id FK
        boolean is_active
    }
    DEPARTMENTS {
        int department_id PK
        varchar department_code UK
        varchar department_name UK
        varchar floor_location
        boolean is_active
    }
    DOCTORS {
        int doctor_id PK
        varchar doctor_code UK
        int user_id FK
        int department_id FK
        varchar full_name
        varchar specialization
        varchar license_number UK
        numeric consultation_fee
        boolean is_available
    }
    STAFF {
        int staff_id PK
        varchar staff_code UK
        int user_id FK
        int department_id FK
        varchar full_name
        varchar job_title
        varchar status
    }
    PATIENTS {
        int patient_id PK
        varchar patient_code UK
        varchar full_name
        date date_of_birth
        varchar gender
        varchar blood_group
        varchar phone
    }
    APPOINTMENTS {
        int appointment_id PK
        varchar appointment_code UK
        int patient_id FK
        int doctor_id FK
        int booked_by_user_id FK
        date appointment_date
        time appointment_time
        varchar status
    }
    MEDICAL_RECORDS {
        int record_id PK
        int patient_id FK
        int doctor_id FK
        int appointment_id FK
        date visit_date
        varchar diagnosis
        text symptoms
        text treatment_notes
    }
    PRESCRIPTIONS {
        int prescription_id PK
        varchar prescription_code UK
        int patient_id FK
        int doctor_id FK
        int medical_record_id FK
        date prescribed_date
        varchar status
    }
    PRESCRIPTION_ITEMS {
        int prescription_item_id PK
        int prescription_id FK
        int medicine_id FK
        varchar dosage
        varchar frequency
        int duration_days
        int quantity
    }
    MEDICINES {
        int medicine_id PK
        varchar medicine_code UK
        varchar medicine_name UK
        varchar category
        numeric unit_price
        int stock_quantity
        int reorder_level
        date expiry_date
    }
    INVENTORY_TRANSACTIONS {
        int transaction_id PK
        int medicine_id FK
        int performed_by_user_id FK
        int prescription_id FK
        varchar transaction_type
        int quantity_change
    }
    BILLS {
        int bill_id PK
        varchar invoice_number UK
        int patient_id FK
        int appointment_id FK
        int generated_by_user_id FK
        numeric total_amount
        numeric paid_amount
        varchar status
    }
    BILL_ITEMS {
        int bill_item_id PK
        int bill_id FK
        varchar item_type
        varchar description
        int quantity
        numeric unit_price
        numeric line_total
    }
    PAYMENTS {
        int payment_id PK
        varchar payment_reference UK
        int bill_id FK
        int received_by_user_id FK
        numeric amount
        varchar payment_method
    }
    AUDIT_LOGS {
        bigint audit_id PK
        int user_id FK
        varchar action
        varchar table_name
        varchar record_id
        jsonb old_values
        jsonb new_values
        timestamptz created_at
    }
```

## Cardinality Summary

| Relationship | Cardinality | Referential Integrity Rules |
|---|---|---|
| `roles` → `users` | 1 : N | `ON UPDATE CASCADE ON DELETE RESTRICT` |
| `departments` → `doctors` | 1 : N | `ON UPDATE CASCADE ON DELETE RESTRICT` |
| `departments` → `staff` | 1 : N | `ON UPDATE CASCADE ON DELETE SET NULL` |
| `users` → `doctors` / `staff` | 1 : 0..1 | `ON UPDATE CASCADE ON DELETE SET NULL` |
| `patients` → `appointments` | 1 : N | `ON UPDATE CASCADE ON DELETE RESTRICT` |
| `doctors` → `appointments` | 1 : N | `ON UPDATE CASCADE ON DELETE RESTRICT` |
| `appointments` → `medical_records` | 1 : 0..1 | `ON UPDATE CASCADE ON DELETE SET NULL` |
| `prescriptions` → `prescription_items` | 1 : N | `ON UPDATE CASCADE ON DELETE CASCADE` |
| `medicines` → `prescription_items` | 1 : N | `ON UPDATE CASCADE ON DELETE RESTRICT` |
| `medicines` → `inventory_transactions` | 1 : N | `ON UPDATE CASCADE ON DELETE RESTRICT` |
| `bills` → `bill_items` | 1 : N | `ON UPDATE CASCADE ON DELETE CASCADE` |
| `bills` → `payments` | 1 : N | `ON UPDATE CASCADE ON DELETE RESTRICT` |
