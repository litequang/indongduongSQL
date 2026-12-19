ALTER TABLE sales_order_items ADD COLUMN supply ENUM('EXTERNAL','CUSTOMER','INTERNAL','STOCK') NOT NULL DEFAULT 'EXTERNAL';
ALTER TABLE production_finishing_handoffs
 MODIFY order_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
 MODIFY production_item_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
 ADD COLUMN direct_item_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
 ADD COLUMN source_note VARCHAR(1000) NOT NULL DEFAULT '',
 ADD COLUMN source_lot_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
 ADD COLUMN received_by CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
 ADD FOREIGN KEY(direct_item_id) REFERENCES sales_order_items(id),
 ADD FOREIGN KEY(received_by) REFERENCES users(id),
 ADD CONSTRAINT chk_handoff_source CHECK(
 (direct_item_id IS NULL AND order_id IS NOT NULL AND production_item_id IS NOT NULL)
 OR (direct_item_id IS NOT NULL AND order_id IS NULL AND production_item_id IS NULL AND allocation_id IS NULL AND replacement=0 AND received_by IS NOT NULL AND quantity>0));
ALTER TABLE finished_goods ADD COLUMN quarantined INT UNSIGNED NOT NULL DEFAULT 0;
ALTER TABLE inventory_movements MODIFY kind ENUM('ACCEPTED','DISPATCHED','REVERSED','RESTOCKED','SCRAPPED','CUSTOMER_HOLD','QUARANTINED','RESERVED','TRANSFERRED') NOT NULL;
ALTER TABLE image_registry MODIFY target_type ENUM('DESIGN','PRODUCTION','AVATAR','REPRINT') NOT NULL;
CREATE TABLE reprint_requests (
 id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
 handoff_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 root_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 allocation_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL UNIQUE,
 quantity INT UNSIGNED NOT NULL CHECK(quantity>0),
 reason VARCHAR(1000) NOT NULL,
 image_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
 requester CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 reviewer CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
 decision_note VARCHAR(1000) NOT NULL DEFAULT '',
 status ENUM('PENDING','APPROVED','DECLINED','RUNNING','INSPECTED') NOT NULL DEFAULT 'PENDING',
 open_slot TINYINT GENERATED ALWAYS AS (IF(status IN ('PENDING','APPROVED','RUNNING'),1,NULL)) PERSISTENT,
 version INT UNSIGNED NOT NULL DEFAULT 1,
 material_note VARCHAR(500) NOT NULL DEFAULT '',
 cost_vnd BIGINT UNSIGNED NULL,
 created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
 UNIQUE KEY uq_open_reprint(root_id,open_slot),
 FOREIGN KEY(handoff_id) REFERENCES finished_goods_acceptances(id),
 FOREIGN KEY(root_id) REFERENCES production_allocations(id),
 FOREIGN KEY(allocation_id) REFERENCES production_allocations(id),
 FOREIGN KEY(image_id) REFERENCES image_registry(id),
 FOREIGN KEY(requester) REFERENCES users(id),
 FOREIGN KEY(reviewer) REFERENCES users(id),
 INDEX ix_request_status(status,created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
