-- phpMyAdmin SQL Dump
-- version 5.2.1
-- https://www.phpmyadmin.net/
--
-- Host: 127.0.0.1
-- Generation Time: Dec 02, 2026 at 04:40 PM
-- Server version: 10.4.32-MariaDB
-- PHP Version: 8.2.12

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Database: `dental_clinic`
--

-- --------------------------------------------------------

--
-- Table structure for table `appointments`
--

CREATE TABLE `appointments` (
  `id` varchar(20) NOT NULL,
  `patient_id` varchar(20) NOT NULL,
  `patient_name` varchar(201) NOT NULL,
  `doctor_id` varchar(20) NOT NULL,
  `doctor_name` varchar(201) NOT NULL,
  `date` date NOT NULL,
  `time` time NOT NULL,
  `treatment_type` varchar(150) NOT NULL,
  `booked_price` decimal(10,2) DEFAULT NULL,
  `booked_vat_percentage` decimal(5,2) DEFAULT NULL,
  `status` enum('scheduled','completed','cancelled','confirmed') NOT NULL,
  `notes` text DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `treatment_type_id` varchar(50) DEFAULT NULL,
  `duration_minutes` int(11) DEFAULT 30,
  `end_time` time DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `appointments`
--

INSERT INTO `appointments` (`id`, `patient_id`, `patient_name`, `doctor_id`, `doctor_name`, `date`, `time`, `treatment_type`, `booked_price`, `booked_vat_percentage`, `status`, `notes`, `created_at`, `updated_at`, `treatment_type_id`, `duration_minutes`, `end_time`) VALUES
('a1796225205417', 'p17870633162691896', 'Noor Suboh', 'd17799719098443667', 'Dr. Hasan Omar', '2026-12-03', '09:00:00', 'Cleaning & Check-up', 400.00, 18.00, 'confirmed', NULL, '2026-12-02 15:26:45', '2026-12-02 15:27:34', 'tt1', 30, '09:30:00'),
('a1796225421770', 'p17781529662076677', 'Lara Khoury', 'd17799719098443667', 'Dr. Hasan Omar', '2026-12-16', '10:20:00', 'Root Canal', 600.00, 18.00, 'confirmed', NULL, '2026-12-02 15:30:21', '2026-12-02 15:33:21', 'tt3', 60, '11:20:00'),
('a1796225463189', 'p17781529662076677', 'Lara Khoury', 'd17799719098443667', 'Dr. Hasan Omar', '2026-12-17', '09:40:00', 'Cleaning & Check-up', 400.00, 18.00, 'scheduled', NULL, '2026-12-02 15:31:03', '2026-12-02 15:31:03', 'tt1', 30, '10:10:00'),
('a1796225546938', 'p202612020000002', 'Weam Makhoul', 'd17799719098443667', 'Dr. Hasan Omar', '2026-12-16', '10:00:00', 'Consultation', 200.00, 18.00, 'confirmed', NULL, '2026-12-02 15:32:26', '2026-12-02 15:33:19', 'tt6', 10, '10:10:00'),
('a1796225725964', 'p202612020000001', 'Mahmood Hamed', 'd17799719098443667', 'Dr. Hasan Omar', '2026-12-18', '09:00:00', 'Root Canal', 600.00, 18.00, 'confirmed', NULL, '2026-12-02 15:35:25', '2026-12-02 15:36:03', 'tt3', 60, '10:00:00');

-- --------------------------------------------------------

--
-- Table structure for table `clinic_settings`
--

CREATE TABLE `clinic_settings` (
  `setting_key` varchar(100) NOT NULL,
  `setting_value` text DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `clinic_settings`
--

INSERT INTO `clinic_settings` (`setting_key`, `setting_value`) VALUES
('automatic_invoicing', '1'),
('clinic_address', 'Ma\'alot-Tarshiha'),
('clinic_name', 'Dental Clinic'),
('clinic_phone', '+972-XX-XXXXXXX'),
('closing_time', '19:00'),
('email_notifications', '1'),
('opening_time', '09:00'),
('sms_reminders', '1'),
('vat_percentage', '18');

-- --------------------------------------------------------

--
-- Table structure for table `doctor_availability`
--

CREATE TABLE `doctor_availability` (
  `id` int(11) NOT NULL,
  `doctor_id` varchar(50) NOT NULL,
  `day_name` varchar(20) NOT NULL,
  `opening_time` time NOT NULL,
  `closing_time` time NOT NULL,
  `is_active` tinyint(1) DEFAULT 1,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `doctor_availability`
--

INSERT INTO `doctor_availability` (`id`, `doctor_id`, `day_name`, `opening_time`, `closing_time`, `is_active`, `created_at`, `updated_at`) VALUES
(1, 'd17799719098443667', 'Sunday', '09:00:00', '19:00:00', 1, '2026-06-04 10:12:50', '2026-06-04 10:12:50'),
(2, 'd17799719098443667', 'Monday', '09:00:00', '19:00:00', 1, '2026-06-04 10:12:50', '2026-06-04 10:12:50'),
(3, 'd17799719098443667', 'Tuesday', '09:00:00', '19:00:00', 1, '2026-06-04 10:12:50', '2026-06-04 10:12:50'),
(4, 'd17799719098443667', 'Wednesday', '09:00:00', '19:00:00', 1, '2026-06-04 10:12:50', '2026-06-04 10:12:50'),
(5, 'd17799719098443667', 'Thursday', '09:00:00', '19:00:00', 1, '2026-06-04 10:12:50', '2026-06-04 10:12:50'),
(6, 'd17799719098443667', 'Friday', '09:00:00', '14:00:00', 1, '2026-06-04 10:12:50', '2026-06-04 10:12:50'),
(13, 'd202612020000001', 'Sunday', '09:00:00', '19:00:00', 1, '2026-12-02 14:52:07', '2026-12-02 14:52:07'),
(14, 'd202612020000001', 'Monday', '09:00:00', '19:00:00', 1, '2026-12-02 14:52:07', '2026-12-02 14:52:07'),
(15, 'd202612020000001', 'Tuesday', '09:00:00', '19:00:00', 1, '2026-12-02 14:52:07', '2026-12-02 14:52:07'),
(16, 'd202612020000001', 'Wednesday', '09:00:00', '19:00:00', 1, '2026-12-02 14:52:07', '2026-12-02 14:52:07'),
(17, 'd202612020000001', 'Thursday', '09:00:00', '19:00:00', 1, '2026-12-02 14:52:07', '2026-12-02 14:52:07'),
(18, 'd202612020000001', 'Friday', '09:00:00', '14:00:00', 1, '2026-12-02 14:52:07', '2026-12-02 14:52:07'),
(19, 'd202612020000002', 'Sunday', '09:00:00', '19:00:00', 1, '2026-12-02 14:52:07', '2026-12-02 14:52:07'),
(20, 'd202612020000002', 'Monday', '09:00:00', '19:00:00', 1, '2026-12-02 14:52:07', '2026-12-02 14:52:07'),
(21, 'd202612020000002', 'Tuesday', '09:00:00', '19:00:00', 1, '2026-12-02 14:52:07', '2026-12-02 14:52:07'),
(22, 'd202612020000002', 'Wednesday', '09:00:00', '19:00:00', 1, '2026-12-02 14:52:07', '2026-12-02 14:52:07'),
(23, 'd202612020000002', 'Thursday', '09:00:00', '19:00:00', 1, '2026-12-02 14:52:07', '2026-12-02 14:52:07'),
(24, 'd202612020000002', 'Friday', '09:00:00', '14:00:00', 1, '2026-12-02 14:52:07', '2026-12-02 14:52:07');

-- --------------------------------------------------------

--
-- Table structure for table `doctor_time_off`
--

CREATE TABLE `doctor_time_off` (
  `id` varchar(50) NOT NULL,
  `doctor_id` varchar(50) NOT NULL,
  `start_date` date NOT NULL,
  `end_date` date NOT NULL,
  `reason` text DEFAULT NULL,
  `status` varchar(20) DEFAULT 'pending',
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `invoices`
--

CREATE TABLE `invoices` (
  `id` varchar(20) NOT NULL,
  `patient_id` varchar(20) NOT NULL,
  `appointment_id` varchar(50) DEFAULT NULL,
  `patient_name` varchar(201) NOT NULL,
  `date` date NOT NULL,
  `amount` decimal(10,2) NOT NULL,
  `status` enum('paid','pending','overdue','unpaid','partial') NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Table structure for table `invoice_items`
--

CREATE TABLE `invoice_items` (
  `id` int(11) NOT NULL,
  `invoice_id` varchar(20) NOT NULL,
  `description` varchar(255) NOT NULL,
  `cost` decimal(10,2) NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Table structure for table `medical_records`
--

CREATE TABLE `medical_records` (
  `id` varchar(20) NOT NULL,
  `patient_id` varchar(20) NOT NULL,
  `allergies` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL CHECK (json_valid(`allergies`)),
  `conditions` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL CHECK (json_valid(`conditions`)),
  `medications` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL CHECK (json_valid(`medications`)),
  `blood_type` varchar(5) DEFAULT NULL,
  `notes` text DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Table structure for table `payments`
--

CREATE TABLE `payments` (
  `id` varchar(50) NOT NULL,
  `invoice_id` varchar(50) NOT NULL,
  `patient_id` varchar(50) NOT NULL,
  `amount` decimal(10,2) NOT NULL,
  `payment_method` varchar(50) NOT NULL,
  `date` date NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `treatments`
--

CREATE TABLE `treatments` (
  `id` varchar(20) NOT NULL,
  `patient_id` varchar(20) NOT NULL,
  `doctor_id` varchar(20) NOT NULL,
  `date` date NOT NULL,
  `description` text NOT NULL,
  `materials` text DEFAULT NULL,
  `cost` decimal(10,2) NOT NULL,
  `appointment_id` varchar(20) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Table structure for table `treatment_types`
--

CREATE TABLE `treatment_types` (
  `id` varchar(50) NOT NULL,
  `name` varchar(150) NOT NULL,
  `duration_minutes` int(11) NOT NULL,
  `price` decimal(10,2) DEFAULT 0.00,
  `status` varchar(20) DEFAULT 'active',
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `treatment_types`
--

INSERT INTO `treatment_types` (`id`, `name`, `duration_minutes`, `price`, `status`, `created_at`) VALUES
('tt1', 'Cleaning & Check-up', 30, 400.00, 'active', '2026-06-02 13:22:02'),
('tt2', 'Filling', 30, 200.00, 'active', '2026-06-02 13:22:02'),
('tt3', 'Root Canal', 60, 600.00, 'active', '2026-06-02 13:22:02'),
('tt4', 'Tooth Extraction', 10, 200.00, 'active', '2026-06-02 13:22:02'),
('tt5', 'Whitening', 60, 1200.00, 'active', '2026-06-02 13:22:02'),
('tt6', 'Consultation', 10, 200.00, 'active', '2026-06-02 13:22:02');

-- --------------------------------------------------------

--
-- Table structure for table `users`
--

CREATE TABLE `users` (
  `id` varchar(20) NOT NULL,
  `email` varchar(255) NOT NULL,
  `password` varchar(255) NOT NULL,
  `role` enum('patient','doctor','manager') NOT NULL,
  `first_name` varchar(100) NOT NULL,
  `last_name` varchar(100) NOT NULL,
  `phone` varchar(30) DEFAULT NULL,
  `birth_date` date DEFAULT NULL,
  `id_number` varchar(50) DEFAULT NULL,
  `avatar` longtext DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `status` varchar(20) DEFAULT 'active',
  `password_changed_at` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `users`
--

INSERT INTO `users` (`id`, `email`, `password`, `role`, `first_name`, `last_name`, `phone`, `birth_date`, `id_number`, `avatar`, `created_at`, `updated_at`, `status`, `password_changed_at`) VALUES
('d17799719098443667', 'hasanromar2002@gmail.com', '$2b$10$wEZ3Iriif5FpyTboy0QTwetHWKv2UfJT/5TLcW/gxp5Z0Vn6Nl/vK', 'doctor', 'Hasan', 'Omar', '0549395561', '2002-06-23', NULL, NULL, '2026-12-02 14:52:05', '2026-12-02 15:00:38', 'active', NULL),
('d202612020000001', 'kamal.khoury.61@hotmail.com', '$2b$10$F9G02iiO6tjcv6aZY2chLO3OuDrIwcxU8kVC25Gs5QcmXbWm1wfX2', 'doctor', 'Kamal', 'Khoury', '0522768255', '1961-09-13', NULL, NULL, '2026-12-02 14:52:05', '2026-12-02 15:01:55', 'active', NULL),
('d202612020000002', 'eliaskhr125@gmail.com', '$2b$10$VvdI2J1S36FnoJDvUkqFb.Ft8MYlhnMhjjnkrKnct4CGMHK0ESMn2', 'doctor', 'Elias', 'Khoury', '0534274720', '1995-04-22', NULL, NULL, '2026-12-02 14:52:05', '2026-12-02 15:01:37', 'active', NULL),
('m2', 'loay_kh_1997@hotmail.com', '$2b$10$KmjfZ1VgUAslOeM4mKRbNOq9HO6wuisjjETjnmUWSHRi1xURCL4N2', 'manager', 'Loay', 'Khoury', '0526643414', '1997-02-25', NULL, NULL, '2026-12-02 14:52:05', '2026-12-02 15:01:25', 'active', NULL),
('p17781529662076677', 'larakh51@gmail.com', '$2b$10$ut9XQ42IyOkksoafK.TiKeKaoJFl2hwN8ZO3./4p4iPmcOQH07VPy', 'patient', 'Lara', 'Khoury', '0526760770', '2001-01-05', NULL, NULL, '2026-12-02 14:52:05', '2026-12-02 15:01:07', 'active', NULL),
('p17870633162691896', 'noorsuboh123n@gmail.com', '$2b$10$t4MZTf5wO7TClWN8mgyYcOd70mBAGkNQZ4uPq5touedElIzhFW7kK', 'patient', 'Noor', 'Suboh', '0585667896', '2003-12-08', NULL, NULL, '2026-12-02 14:52:05', '2026-12-02 15:00:51', 'active', NULL),
('p202612020000001', 'mh835312@gmail.com', '$2b$10$dt.r6Ghmz1T6cg/9nXVlfeSjFuz616mRvqYlysZGw4FAGjE9m8J4.', 'patient', 'Mahmood', 'Hamed', '0502824426', '2001-10-29', NULL, NULL, '2026-12-02 14:52:05', '2026-12-02 15:02:42', 'active', NULL),
('p202612020000002', 'weammakhoul1@gmail.com', '$2b$10$GQWTuZNRsi/glaj7maK5ou5eqcFlHsI3UQufZzdpuZyMKPwX282Uu', 'patient', 'Weam', 'Makhoul', '0542024626', '1999-09-23', NULL, NULL, '2026-12-02 14:52:05', '2026-12-02 15:02:07', 'active', NULL),
('p202612020000003', 'linakh30@hotmail.com', '$2b$10$ZiuUXWIVKFouNl7TLMPXv.xME3UZpiW6JWHdRhTsvEl3uR.ozg1Ce', 'patient', 'Lina', 'Khoury', '0528854248', '1971-12-30', NULL, NULL, '2026-12-02 14:52:05', '2026-12-02 15:02:23', 'active', NULL);

-- --------------------------------------------------------

--
-- Stand-in structure for view `v_doctor_schedule`
-- (See below for the actual view)
--
CREATE TABLE `v_doctor_schedule` (
`doctor_id` varchar(20)
,`doctor_name` varchar(201)
,`appointment_id` varchar(20)
,`date` date
,`time` time
,`patient_id` varchar(20)
,`patient_name` varchar(201)
,`treatment_type` varchar(150)
,`status` enum('scheduled','completed','cancelled','confirmed')
);

-- --------------------------------------------------------

--
-- Stand-in structure for view `v_invoice_item_totals`
-- (See below for the actual view)
--
CREATE TABLE `v_invoice_item_totals` (
`invoice_id` varchar(20)
,`patient_id` varchar(20)
,`patient_name` varchar(201)
,`invoice_amount` decimal(10,2)
,`items_total` decimal(32,2)
,`difference` decimal(33,2)
);

-- --------------------------------------------------------

--
-- Stand-in structure for view `v_open_invoices`
-- (See below for the actual view)
--
CREATE TABLE `v_open_invoices` (
`id` varchar(20)
,`patient_id` varchar(20)
,`patient_name` varchar(201)
,`date` date
,`amount` decimal(10,2)
,`status` enum('paid','pending','overdue','unpaid','partial')
,`days_since_issue` int(7)
);

-- --------------------------------------------------------

--
-- Stand-in structure for view `v_patient_visit_history`
-- (See below for the actual view)
--
CREATE TABLE `v_patient_visit_history` (
`patient_id` varchar(20)
,`first_name` varchar(100)
,`last_name` varchar(100)
,`treatment_id` varchar(20)
,`treatment_date` date
,`description` text
,`materials` text
,`cost` decimal(10,2)
,`doctor_id` varchar(20)
,`doctor_full_name` varchar(201)
,`appointment_id` varchar(20)
);

-- --------------------------------------------------------

--
-- Stand-in structure for view `v_upcoming_appointments`
-- (See below for the actual view)
--
CREATE TABLE `v_upcoming_appointments` (
`id` varchar(20)
,`date` date
,`time` time
,`status` enum('scheduled','completed','cancelled','confirmed')
,`treatment_type` varchar(150)
,`notes` text
,`patient_id` varchar(20)
,`patient_name` varchar(201)
,`doctor_id` varchar(20)
,`doctor_name` varchar(201)
);

-- --------------------------------------------------------

--
-- Structure for view `v_doctor_schedule`
--
DROP TABLE IF EXISTS `v_doctor_schedule`;

CREATE ALGORITHM=UNDEFINED DEFINER=`root`@`localhost` SQL SECURITY DEFINER VIEW `v_doctor_schedule`  AS SELECT `a`.`doctor_id` AS `doctor_id`, `a`.`doctor_name` AS `doctor_name`, `a`.`id` AS `appointment_id`, `a`.`date` AS `date`, `a`.`time` AS `time`, `a`.`patient_id` AS `patient_id`, `a`.`patient_name` AS `patient_name`, `a`.`treatment_type` AS `treatment_type`, `a`.`status` AS `status` FROM `appointments` AS `a` ORDER BY `a`.`doctor_id` ASC, `a`.`date` ASC, `a`.`time` ASC ;

-- --------------------------------------------------------

--
-- Structure for view `v_invoice_item_totals`
--
DROP TABLE IF EXISTS `v_invoice_item_totals`;

CREATE ALGORITHM=UNDEFINED DEFINER=`root`@`localhost` SQL SECURITY DEFINER VIEW `v_invoice_item_totals`  AS SELECT `i`.`id` AS `invoice_id`, `i`.`patient_id` AS `patient_id`, `i`.`patient_name` AS `patient_name`, `i`.`amount` AS `invoice_amount`, coalesce(sum(`ii`.`cost`),0) AS `items_total`, `i`.`amount`- coalesce(sum(`ii`.`cost`),0) AS `difference` FROM (`invoices` `i` left join `invoice_items` `ii` on(`ii`.`invoice_id` = `i`.`id`)) GROUP BY `i`.`id`, `i`.`patient_id`, `i`.`patient_name`, `i`.`amount` ;

-- --------------------------------------------------------

--
-- Structure for view `v_open_invoices`
--
DROP TABLE IF EXISTS `v_open_invoices`;

CREATE ALGORITHM=UNDEFINED DEFINER=`root`@`localhost` SQL SECURITY DEFINER VIEW `v_open_invoices`  AS SELECT `i`.`id` AS `id`, `i`.`patient_id` AS `patient_id`, `i`.`patient_name` AS `patient_name`, `i`.`date` AS `date`, `i`.`amount` AS `amount`, `i`.`status` AS `status`, to_days(curdate()) - to_days(`i`.`date`) AS `days_since_issue` FROM `invoices` AS `i` WHERE `i`.`status` in ('pending','overdue') ORDER BY `i`.`date` ASC ;

-- --------------------------------------------------------

--
-- Structure for view `v_patient_visit_history`
--
DROP TABLE IF EXISTS `v_patient_visit_history`;

CREATE ALGORITHM=UNDEFINED DEFINER=`root`@`localhost` SQL SECURITY DEFINER VIEW `v_patient_visit_history`  AS SELECT `t`.`patient_id` AS `patient_id`, `u`.`first_name` AS `first_name`, `u`.`last_name` AS `last_name`, `t`.`id` AS `treatment_id`, `t`.`date` AS `treatment_date`, `t`.`description` AS `description`, `t`.`materials` AS `materials`, `t`.`cost` AS `cost`, `t`.`doctor_id` AS `doctor_id`, concat(`d`.`first_name`,' ',`d`.`last_name`) AS `doctor_full_name`, `t`.`appointment_id` AS `appointment_id` FROM ((`treatments` `t` join `users` `u` on(`u`.`id` = `t`.`patient_id`)) join `users` `d` on(`d`.`id` = `t`.`doctor_id`)) ORDER BY `t`.`patient_id` ASC, `t`.`date` DESC ;

-- --------------------------------------------------------

--
-- Structure for view `v_upcoming_appointments`
--
DROP TABLE IF EXISTS `v_upcoming_appointments`;

CREATE ALGORITHM=UNDEFINED DEFINER=`root`@`localhost` SQL SECURITY DEFINER VIEW `v_upcoming_appointments`  AS SELECT `a`.`id` AS `id`, `a`.`date` AS `date`, `a`.`time` AS `time`, `a`.`status` AS `status`, `a`.`treatment_type` AS `treatment_type`, `a`.`notes` AS `notes`, `a`.`patient_id` AS `patient_id`, `a`.`patient_name` AS `patient_name`, `a`.`doctor_id` AS `doctor_id`, `a`.`doctor_name` AS `doctor_name` FROM `appointments` AS `a` WHERE `a`.`date` >= curdate() AND `a`.`status` in ('scheduled','confirmed') ORDER BY `a`.`date` ASC, `a`.`time` ASC ;

--
-- Indexes for dumped tables
--

--
-- Indexes for table `appointments`
--
ALTER TABLE `appointments`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_appointments_patient_id` (`patient_id`),
  ADD KEY `idx_appointments_doctor_id` (`doctor_id`),
  ADD KEY `idx_appointments_date` (`date`),
  ADD KEY `idx_appointments_status` (`status`),
  ADD KEY `idx_appointments_doctor_date_time` (`doctor_id`,`date`,`time`),
  ADD KEY `idx_appointments_patient_date` (`patient_id`,`date`);

--
-- Indexes for table `clinic_settings`
--
ALTER TABLE `clinic_settings`
  ADD PRIMARY KEY (`setting_key`);

--
-- Indexes for table `doctor_availability`
--
ALTER TABLE `doctor_availability`
  ADD PRIMARY KEY (`id`);

--
-- Indexes for table `doctor_time_off`
--
ALTER TABLE `doctor_time_off`
  ADD PRIMARY KEY (`id`);

--
-- Indexes for table `invoices`
--
ALTER TABLE `invoices`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `unique_invoice_appointment` (`appointment_id`),
  ADD KEY `idx_invoices_patient_id` (`patient_id`),
  ADD KEY `idx_invoices_status` (`status`),
  ADD KEY `idx_invoices_date` (`date`),
  ADD KEY `idx_invoices_patient_status` (`patient_id`,`status`);

--
-- Indexes for table `invoice_items`
--
ALTER TABLE `invoice_items`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_invoice_items_invoice_id` (`invoice_id`);

--
-- Indexes for table `medical_records`
--
ALTER TABLE `medical_records`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `patient_id` (`patient_id`),
  ADD UNIQUE KEY `idx_medical_records_patient_id` (`patient_id`);

--
-- Indexes for table `payments`
--
ALTER TABLE `payments`
  ADD PRIMARY KEY (`id`);

--
-- Indexes for table `treatments`
--
ALTER TABLE `treatments`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_treatments_patient_id` (`patient_id`),
  ADD KEY `idx_treatments_doctor_id` (`doctor_id`),
  ADD KEY `idx_treatments_date` (`date`),
  ADD KEY `idx_treatments_appointment_id` (`appointment_id`);

--
-- Indexes for table `treatment_types`
--
ALTER TABLE `treatment_types`
  ADD PRIMARY KEY (`id`);

--
-- Indexes for table `users`
--
ALTER TABLE `users`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `email` (`email`),
  ADD KEY `idx_users_role` (`role`),
  ADD KEY `idx_users_last_name` (`last_name`);

--
-- AUTO_INCREMENT for dumped tables
--

--
-- AUTO_INCREMENT for table `doctor_availability`
--
ALTER TABLE `doctor_availability`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=25;

--
-- AUTO_INCREMENT for table `invoice_items`
--
ALTER TABLE `invoice_items`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT;

--
-- Constraints for dumped tables
--

--
-- Constraints for table `appointments`
--
ALTER TABLE `appointments`
  ADD CONSTRAINT `fk_appointments_doctor` FOREIGN KEY (`doctor_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_appointments_patient` FOREIGN KEY (`patient_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Constraints for table `invoices`
--
ALTER TABLE `invoices`
  ADD CONSTRAINT `fk_invoices_patient` FOREIGN KEY (`patient_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Constraints for table `invoice_items`
--
ALTER TABLE `invoice_items`
  ADD CONSTRAINT `fk_invoice_items_invoice` FOREIGN KEY (`invoice_id`) REFERENCES `invoices` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Constraints for table `medical_records`
--
ALTER TABLE `medical_records`
  ADD CONSTRAINT `fk_medical_records_patient` FOREIGN KEY (`patient_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Constraints for table `treatments`
--
ALTER TABLE `treatments`
  ADD CONSTRAINT `fk_treatments_appointment` FOREIGN KEY (`appointment_id`) REFERENCES `appointments` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_treatments_doctor` FOREIGN KEY (`doctor_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_treatments_patient` FOREIGN KEY (`patient_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
