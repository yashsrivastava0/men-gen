SCR-001 /sign_in -> SCR-002, SCR-003, SCR-019, SCR-036
SCR-002 /enter_the_sms_code -> SCR-003, SCR-005, SCR-019, SCR-033, SCR-036
SCR-003 /services_home -> SCR-001, SCR-004, SCR-010, SCR-028, SCR-S001, SCR-S003, SCR-S005, SCR-S006, SCR-S009
SCR-004 /service_and_price/:service_id -> SCR-005, SCR-009
SCR-005 /saved_addresses -> SCR-006, SCR-007, SCR-009
SCR-006 /pin_the_home_on_the_map -> SCR-005
SCR-007 /choose_a_day_and_slot -> SCR-008
SCR-008 /photos_and_note -> SCR-009
SCR-009 /check_and_book -> SCR-008, SCR-011
SCR-010 /my_bookings -> SCR-011, SCR-017
SCR-011 /booking_details/:booking_id -> SCR-014, SCR-015, SCR-016, SCR-017, SCR-039
SCR-012 /track_the_arrival -> SCR-013
SCR-013 /chat_with_the_professional -> -
SCR-014 /about_the_professional/:professional_id -> SCR-012, SCR-018
SCR-015 /extra_work_request/:extra_work_id -> -
SCR-016 /move_the_booking/:booking_id -> SCR-017
SCR-017 /cancel_the_booking/:booking_id -> -
SCR-018 /rate_the_job/:booking_id -> -
SCR-019 /job_offers -> SCR-020, SCR-021, SCR-022, SCR-027, SCR-031, SCR-S003, SCR-S005, SCR-S006, SCR-S009
SCR-020 /my_day -> SCR-021
SCR-021 /job_page/:booking_id -> SCR-022, SCR-025
SCR-022 /enter_the_start_code/:booking_id -> SCR-023
SCR-023 /before_and_after_photos -> SCR-024, SCR-026
SCR-024 /add_extra_work -> SCR-030
SCR-025 /chat_with_the_customer -> SCR-022
SCR-026 /waiting_to_be_sent -> SCR-023
SCR-027 /working_days_and_areas -> SCR-019
SCR-028 /pay_for_the_job/:extra_work_id -> SCR-029
SCR-029 /receipt/:payment_id -> SCR-018
SCR-030 /finish_and_bill -> -
SCR-031 /earnings -> SCR-032
SCR-032 /payout_details/:weekly_payout_id -> -
SCR-033 /apply_to_work_with_us -> SCR-034
SCR-034 /upload_the_papers -> SCR-035
SCR-035 /application_progress/:professional_id -> SCR-034
SCR-036 /applications_to_check -> SCR-037, SCR-038, SCR-041, SCR-S003, SCR-S005, SCR-S006, SCR-S009
SCR-037 /application_review/:professional_id -> SCR-038
SCR-038 /check_a_paper/:id_paper_id -> SCR-037
SCR-039 /raise_a_complaint -> SCR-040
SCR-040 /complaint_progress/:complaint_id -> -
SCR-041 /today_s_jobs -> SCR-042, SCR-044
SCR-042 /job_overview/:booking_id -> SCR-043
SCR-043 /give_the_job_to_someone_else/:booking_id -> -
SCR-044 /open_complaints -> SCR-045, SCR-046
SCR-045 /complaint_and_evidence/:complaint_id -> SCR-046
SCR-046 /decide_the_complaint/:complaint_id -> SCR-045
SCR-S001 /customer_form/:customer_id? -> SCR-S002, SCR-S004, SCR-S011, SCR-S012
SCR-S002 /add_photos -> -
SCR-S003 /contact_info -> -
SCR-S004 /professional_list -> -
SCR-S005 /professional_profile -> SCR-S006
SCR-S006 /settings -> SCR-S003, SCR-S007, SCR-S008, SCR-S010
SCR-S007 /language -> -
SCR-S008 /notification_settings -> -
SCR-S009 /notifications -> -
SCR-S010 /delete_account -> -
SCR-S011 /consent_and_age -> -
SCR-S012 /permission_explanation -> -
