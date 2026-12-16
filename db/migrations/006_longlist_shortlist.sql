-- Longlist / shortlist univerzit a zúžení UCAS na firm / insurance.
-- list_stage: NULL = mimo seznamy, 'longlist' = zajímá mě, 'shortlist' = finální přihlášky (limity UK 5, Irsko 10).
ALTER TABLE programs ADD COLUMN list_stage TEXT CHECK(list_stage IN ('longlist', 'shortlist'));
-- ucas_choice: jen u programů v shortlistu z UK; nejvýš jeden firm a jeden insurance.
ALTER TABLE programs ADD COLUMN ucas_choice TEXT CHECK(ucas_choice IN ('firm', 'insurance'));

-- G12-S2 se z aplikace odstranilo (v druhém semestru už se jen opakuje na IB zkoušky).
-- Mažou se jen prázdné (neznámkované) řádky, známky zůstanou zachované.
DELETE FROM assessments WHERE term = 'G12-S2' AND grade IS NULL;
