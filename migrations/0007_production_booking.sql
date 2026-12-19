-- Record the production customer-terms version without adding personal details.
ALTER TABLE appointments ADD COLUMN customer_terms_version TEXT
  CHECK(customer_terms_version IS NULL OR customer_terms_version='production-v1');
UPDATE app_metadata SET value='7' WHERE key='schema_version';
