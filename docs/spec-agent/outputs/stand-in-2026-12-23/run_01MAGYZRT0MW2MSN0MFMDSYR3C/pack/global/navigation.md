SCR-001 /sign_in -> SCR-002, SCR-004, SCR-019, SCR-045, SCR-070, SCR-073, SCR-079, SCR-092, SCR-107, SCR-109, SCR-113, SCR-118, SCR-122, SCR-127, SCR-130, SCR-S002
SCR-002 /verify_phone_code -> SCR-004, SCR-019, SCR-045, SCR-070, SCR-073, SCR-092, SCR-107, SCR-109, SCR-113, SCR-118, SCR-122, SCR-127, SCR-130
SCR-003 /staff_access -> -
SCR-004 /bookings -> SCR-005, SCR-006, SCR-009, SCR-013, SCR-014, SCR-049, SCR-080, SCR-097, SCR-S004, SCR-S006
SCR-005 /booking_details/:booking_id -> SCR-006, SCR-014
SCR-006 /new_booking -> SCR-007
SCR-007 /booking_submitted/:booking_id -> SCR-004, SCR-005
SCR-008 /register_company -> SCR-006, SCR-080
SCR-009 /company_users -> SCR-010
SCR-010 /add_company_user -> -
SCR-011 /request_a_quote -> SCR-080
SCR-012 /claims -> SCR-013
SCR-013 /raise_a_claim -> SCR-012
SCR-014 /tracked_bookings -> SCR-015, SCR-017
SCR-015 /trip_map -> SCR-016
SCR-016 /trip_progress/:trip_id -> SCR-017
SCR-017 /delivery_proof/:trip_id -> -
SCR-018 /dispatch_board -> SCR-022, SCR-023, SCR-025, SCR-085, SCR-087, SCR-088, SCR-091
SCR-019 /open_bookings -> SCR-018, SCR-020, SCR-021, SCR-080, SCR-081, SCR-097, SCR-130, SCR-S004, SCR-S006
SCR-020 /booking_dispatch/:booking_id -> SCR-021, SCR-086
SCR-021 /assign_truck_driver -> SCR-082, SCR-086
SCR-022 /branch_availability -> SCR-020, SCR-021, SCR-024
SCR-023 /delays_and_breakdowns -> SCR-089
SCR-024 /reassign_trip/:trip_id -> SCR-022
SCR-025 /trip_assignment_details/:trip_id -> -
SCR-026 /my_trips -> SCR-027, SCR-029, SCR-098, SCR-101, SCR-102, SCR-103, SCR-104, SCR-105, SCR-106
SCR-027 /trip_details/:trip_id -> SCR-028, SCR-098
SCR-028 /trip_status -> SCR-096, SCR-098
SCR-029 /trip_documents -> SCR-030, SCR-100
SCR-030 /upload_document -> -
SCR-031 /trip_costs -> SCR-032
SCR-032 /record_expense -> SCR-033
SCR-033 /request_advance -> SCR-034
SCR-034 /report_incident -> -
SCR-035 /fleet_overview -> SCR-039, SCR-044, SCR-111, SCR-115, SCR-116, SCR-S001
SCR-036 /truck_register -> SCR-037, SCR-038
SCR-037 /truck_details/:truck_id -> SCR-038, SCR-040, SCR-043, SCR-112
SCR-038 /edit_truck/:truck_id -> -
SCR-039 /vehicle_documents -> SCR-037, SCR-040
SCR-040 /document_record/:vehicle_document_id -> SCR-118
SCR-041 /maintenance_schedule -> -
SCR-042 /workshop_job/:maintenance_job_id -> SCR-114
SCR-043 /plan_maintenance -> SCR-121
SCR-044 /fleet_usage_report -> -
SCR-045 /finance_overview -> SCR-046, SCR-053, SCR-055, SCR-056, SCR-057, SCR-058, SCR-060, SCR-080, SCR-097, SCR-122, SCR-S004, SCR-S006
SCR-046 /invoice_register -> SCR-047, SCR-050
SCR-047 /create_invoice -> SCR-048
SCR-048 /monthly_contract_billing -> -
SCR-049 /my_invoices -> SCR-050
SCR-050 /invoice/:invoice_id -> SCR-047, SCR-051
SCR-051 /pay_invoice/:invoice_id -> SCR-052
SCR-052 /payment_result/:payment_id -> SCR-051
SCR-053 /rate_cards -> SCR-047
SCR-054 /export_to_tally/:invoice_id -> SCR-075
SCR-055 /edit_rate_card/:rate_card_id -> -
SCR-056 /hired_truck_payments -> SCR-047, SCR-054
SCR-057 /reconcile_payments -> -
SCR-058 /driver_advance_requests -> SCR-059
SCR-059 /driver_settlement -> -
SCR-060 /receivables_ageing -> -
SCR-061 /compliance_records -> SCR-062, SCR-063, SCR-065, SCR-126
SCR-062 /compliance_record_details/:compliance_record_id -> SCR-061, SCR-063
SCR-063 /compliance_record_form/:compliance_record_id? -> SCR-125
SCR-065 /expiring_records -> -
SCR-070 /organisation_overview -> SCR-071, SCR-080, SCR-097, SCR-107, SCR-S004, SCR-S006
SCR-071 /branches -> SCR-072
SCR-072 /branch_details/:branch_id -> SCR-073
SCR-073 /staff_and_roles -> SCR-074, SCR-076, SCR-080, SCR-081, SCR-097, SCR-130, SCR-S004, SCR-S006
SCR-074 /staff_access/:staff_user_id -> SCR-075
SCR-075 /audit_history -> -
SCR-076 /integrations -> SCR-054, SCR-077
SCR-077 /integration_settings/:integration_id -> -
SCR-078 /language_settings -> -
SCR-079 /verify -> SCR-080, SCR-S008, SCR-S009
SCR-080 /profile -> SCR-008, SCR-011, SCR-S004
SCR-081 /branch_trips -> SCR-082
SCR-082 /awaiting_driver_acceptance/:trip_id -> SCR-083
SCR-083 /split_a_load -> SCR-084
SCR-084 /merge_loads -> -
SCR-085 /find_a_hired_truck -> -
SCR-086 /find_a_driver -> SCR-021
SCR-087 /confirm_delivery_proof/:trip_document_id -> -
SCR-088 /proofs_to_confirm -> SCR-087
SCR-089 /handle_a_trip_problem/:trip_id -> SCR-090
SCR-090 /driver_messages -> SCR-022
SCR-091 /live_fleet_map -> -
SCR-092 /current_trip -> SCR-001, SCR-031, SCR-080, SCR-093, SCR-097, SCR-S004, SCR-S006
SCR-093 /accept_trip/:trip_id -> SCR-094, SCR-095
SCR-094 /trip_accepted/:trip_id -> SCR-095
SCR-095 /navigate_to_pickup -> SCR-028, SCR-031
SCR-096 /navigate_to_drop -> SCR-028
SCR-097 /trip_alerts -> -
SCR-098 /delivery_proof_photo -> SCR-099
SCR-099 /proof_confirmation/:trip_document_id -> -
SCR-100 /e_way_bill/:trip_document_id -> SCR-030
SCR-101 /document_preview/:trip_document_id -> -
SCR-102 /waiting_to_send/:trip_update_id -> -
SCR-103 /trip_timeline/:trip_update_id -> -
SCR-104 /trip_history -> SCR-105
SCR-105 /completed_trip/:trip_id -> SCR-103
SCR-106 /dispatcher_chat -> -
SCR-107 /trucks_off_road -> SCR-036, SCR-037, SCR-043, SCR-080, SCR-097, SCR-S004, SCR-S006
SCR-109 /expiry_reminders -> SCR-080, SCR-097, SCR-107, SCR-110, SCR-S004, SCR-S006
SCR-110 /permit_renewals/:vehicle_document_id -> SCR-040
SCR-111 /hired_trucks -> -
SCR-112 /breakdown_job_card -> SCR-120
SCR-113 /my_job_cards -> SCR-042, SCR-080, SCR-097, SCR-114, SCR-S004, SCR-S006
SCR-114 /parts_used/:maintenance_job_id -> SCR-042, SCR-117
SCR-115 /spare_parts_history -> -
SCR-116 /tyre_life -> -
SCR-117 /record_tyre_change/:maintenance_job_id -> SCR-114, SCR-119
SCR-118 /services_due -> SCR-037, SCR-107
SCR-119 /close_job_card/:maintenance_job_id -> -
SCR-120 /workshop_board/:maintenance_job_id -> -
SCR-121 /assign_mechanic/:maintenance_job_id -> SCR-041
SCR-122 /compliance_overview -> SCR-045, SCR-080, SCR-097, SCR-123, SCR-S004, SCR-S006
SCR-123 /licences_and_medical_checks -> SCR-124
SCR-124 /driver_compliance_file -> SCR-063
SCR-125 /truck_compliance_status/:compliance_record_id -> SCR-129
SCR-126 /e_way_bill_validity -> -
SCR-127 /compliance_alerts -> SCR-045, SCR-062, SCR-080, SCR-097, SCR-122, SCR-S004, SCR-S006
SCR-129 /document_archive -> -
SCR-130 /people -> SCR-080, SCR-081, SCR-097, SCR-131, SCR-S004, SCR-S006
SCR-131 /person_details/:staff_user_id -> SCR-132
SCR-132 /invite_or_edit_a_person/:staff_user_id -> SCR-081
SCR-S001 /driver_form/:driver_id? -> -
SCR-S002 /forgot_password -> SCR-S003
SCR-S003 /reset_password -> SCR-001
SCR-S004 /settings -> SCR-078, SCR-S005, SCR-S006, SCR-S007
SCR-S005 /notification_settings -> -
SCR-S006 /help_and_support -> -
SCR-S007 /delete_account -> -
SCR-S008 /consent_and_age -> -
SCR-S009 /permission_explanation -> -
