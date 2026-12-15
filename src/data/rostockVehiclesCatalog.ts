import { BrigadeId, Vehicle } from '../types';

/**
 * Tuple format for compact, complete storage of all vehicles from the
 * official Landkreis Rostock vehicle list ("Fahrzeuge_Landkreis_Rostock.pdf", 12 pages):
 * [tenantId, amtName, municipality, fireDepartment, vehicleType, buildYear, callSign, waterLiters, paCount, extraNotes?]
 */
type RawVehicleRow = [
  tenantId: string,
  amtName: string,
  municipality: string,
  fireDepartment: string,
  vehicleType: string,
  buildYear: string,
  callSign: string,
  waterLiters: number,
  paCount: number,
  extraNotes?: string,
];

const RAW_ROSTOCK_VEHICLES: RawVehicleRow[] = [
  // =========================================================================
  // PAGE 1 — Amt Bad Doberan-Land
  // =========================================================================
  ['amt-bad-doberan-land', 'Amt Bad Doberan-Land', 'Admannshagen-Bargeshagen', 'FF Admannshagen/Bargeshagen', 'FwA JF', '', '', 0, 0],
  ['amt-bad-doberan-land', 'Amt Bad Doberan-Land', 'Admannshagen-Bargeshagen', 'FF Admannshagen/Bargeshagen', 'LF 20', '2021', 'Flo. 001/01/44/01', 2000, 4],
  ['amt-bad-doberan-land', 'Amt Bad Doberan-Land', 'Admannshagen-Bargeshagen', 'FF Admannshagen/Bargeshagen', 'LF 8/6', '', 'Flo. 001/01/42/01', 600, 4],
  ['amt-bad-doberan-land', 'Amt Bad Doberan-Land', 'Admannshagen-Bargeshagen', 'FF Admannshagen/Bargeshagen', 'MTW (MTF)', '', 'Flo. 001/01/19/01', 0, 0, 'Auch FüGr Amt Bad Doberan-Land'],

  ['amt-bad-doberan-land', 'Amt Bad Doberan-Land', 'Hohenfelde', 'FF Hohenfelde', 'FKH (Feldkochherd)', '', '', 0, 0],
  ['amt-bad-doberan-land', 'Amt Bad Doberan-Land', 'Hohenfelde', 'FF Hohenfelde', 'FwA Schlauch', '', '', 0, 0],
  ['amt-bad-doberan-land', 'Amt Bad Doberan-Land', 'Hohenfelde', 'FF Hohenfelde', 'LF 10', '', '', 2000, 4],
  ['amt-bad-doberan-land', 'Amt Bad Doberan-Land', 'Hohenfelde', 'FF Hohenfelde', 'MTW (MTF)', '2008', 'Flo. 047/01/19/01', 0, 0, 'Auch FüGr Amt Bad Doberan-Land'],
  ['amt-bad-doberan-land', 'Amt Bad Doberan-Land', 'Hohenfelde', 'FF Hohenfelde', 'TSF-W', '2001', 'Flo. 047/01/48/01', 750, 4],

  ['amt-bad-doberan-land', 'Amt Bad Doberan-Land', 'Nienhagen', 'FF Nienhagen', 'Anhänger (zweiachsig)', '', '', 0, 0],
  ['amt-bad-doberan-land', 'Amt Bad Doberan-Land', 'Nienhagen', 'FF Nienhagen', 'CBRN-ErkW', '', 'Flo. 075/01/91/01', 0, 0],
  ['amt-bad-doberan-land', 'Amt Bad Doberan-Land', 'Nienhagen', 'FF Nienhagen', 'ELW 1', '', 'Flo. 075/01/11/01', 0, 0, 'Auch FüGr Amt Bad Doberan-Land'],
  ['amt-bad-doberan-land', 'Amt Bad Doberan-Land', 'Nienhagen', 'FF Nienhagen', 'LF 16/12', '', 'Flo. 075/01/44/01', 1600, 4],
  ['amt-bad-doberan-land', 'Amt Bad Doberan-Land', 'Nienhagen', 'FF Nienhagen', 'LF 20', '', 'Flo. 075/01/44/02', 2000, 4],
  ['amt-bad-doberan-land', 'Amt Bad Doberan-Land', 'Nienhagen', 'FF Nienhagen', 'MTW (MTF)', '', 'Flo. 075/01/19/01', 0, 0],
  ['amt-bad-doberan-land', 'Amt Bad Doberan-Land', 'Nienhagen', 'FF Nienhagen', 'STA', '', '', 0, 0],

  ['amt-bad-doberan-land', 'Amt Bad Doberan-Land', 'Bartenshagen-Parkentin', 'FF Parkentin/Bartenshagen', 'FwA TS (TSA)', '2019', '', 0, 0],
  ['amt-bad-doberan-land', 'Amt Bad Doberan-Land', 'Bartenshagen-Parkentin', 'FF Parkentin/Bartenshagen', 'LF 20', '2024', 'Flo. 007/01/44/01', 2600, 4],
  ['amt-bad-doberan-land', 'Amt Bad Doberan-Land', 'Bartenshagen-Parkentin', 'FF Parkentin/Bartenshagen', 'MTW (MTF)', '2019', 'Flo. 007/01/19/01', 0, 2, 'Auch FüGr Amt Bad Doberan-Land'],

  ['amt-bad-doberan-land', 'Amt Bad Doberan-Land', 'Reddelich', 'FF Reddelich', 'LF 10', '2026', 'Flo. 083/01/42/01', 2000, 4],
  ['amt-bad-doberan-land', 'Amt Bad Doberan-Land', 'Reddelich', 'FF Reddelich', 'MTW (MTF)', '2026', 'Flo. 083/01/19/01', 0, 0, 'Auch FüGr Amt Bad Doberan-Land'],

  ['amt-bad-doberan-land', 'Amt Bad Doberan-Land', 'Börgerende-Rethwisch', 'FF Rethwisch', 'Anhänger (einachsig)', '2021', '', 0, 0],
  ['amt-bad-doberan-land', 'Amt Bad Doberan-Land', 'Börgerende-Rethwisch', 'FF Rethwisch', 'FKH (Feldkochherd)', '', '', 0, 0],
  ['amt-bad-doberan-land', 'Amt Bad Doberan-Land', 'Börgerende-Rethwisch', 'FF Rethwisch', 'FwA Rettungsboot', '2020', '', 0, 0],
  ['amt-bad-doberan-land', 'Amt Bad Doberan-Land', 'Börgerende-Rethwisch', 'FF Rethwisch', 'FwA TS (TSA)', '2004', '', 0, 0],
  ['amt-bad-doberan-land', 'Amt Bad Doberan-Land', 'Börgerende-Rethwisch', 'FF Rethwisch', 'LF 8/6', '2000', 'Flo. 017/01/42/01', 600, 4],
  ['amt-bad-doberan-land', 'Amt Bad Doberan-Land', 'Börgerende-Rethwisch', 'FF Rethwisch', 'MTW (MTF)', '2012', 'Flo. 017/01/19/01', 0, 2, 'Auch FüGr Amt Bad Doberan-Land'],
  ['amt-bad-doberan-land', 'Amt Bad Doberan-Land', 'Börgerende-Rethwisch', 'FF Rethwisch', 'MZB', '', 'Flo. 017/01/79/01', 0, 0],

  ['amt-bad-doberan-land', 'Amt Bad Doberan-Land', 'Retschow', 'FF Retschow', 'LF 8/6', '', 'Flo. 086/01/42/01', 600, 4],
  ['amt-bad-doberan-land', 'Amt Bad Doberan-Land', 'Retschow', 'FF Retschow', 'MTW (MTF)', '', 'Flo. 086/01/19/01', 0, 0, 'Auch FüGr Amt Bad Doberan-Land'],
  ['amt-bad-doberan-land', 'Amt Bad Doberan-Land', 'Retschow', 'FF Retschow', 'STA', '', '', 0, 0],

  ['amt-bad-doberan-land', 'Amt Bad Doberan-Land', 'Steffenshagen', 'FF Steffenshagen', 'FwA JF', '', '', 0, 0],
  ['amt-bad-doberan-land', 'Amt Bad Doberan-Land', 'Steffenshagen', 'FF Steffenshagen', 'LF 20', '2001', 'Flo. 099/01/44/01', 1660, 4],
  ['amt-bad-doberan-land', 'Amt Bad Doberan-Land', 'Steffenshagen', 'FF Steffenshagen', 'MTW (MTF)', '', 'Flo. 099/01/19/01', 0, 0, 'Auch FüGr Amt Bad Doberan-Land'],

  ['amt-bad-doberan-land', 'Amt Bad Doberan-Land', 'Wittenbeck', 'FF Wittenbeck', 'Anhänger (einachsig)', '2016', '', 0, 0],
  ['amt-bad-doberan-land', 'Amt Bad Doberan-Land', 'Wittenbeck', 'FF Wittenbeck', 'LF 10', '2024', 'Flo. 117/01/42/01', 2000, 4],
  ['amt-bad-doberan-land', 'Amt Bad Doberan-Land', 'Wittenbeck', 'FF Wittenbeck', 'MTW (MTF)', '2014', 'Flo. 117/01/19/01', 0, 0, 'Auch FüGr Amt Bad Doberan-Land'],

  ['amt-bad-doberan-land', 'Amt Bad Doberan-Land', 'Amt Bad Doberan-Land', 'FüGr Amt Bad Doberan-Land', 'KdoW', '', '', 0, 0],

  // =========================================================================
  // PAGE 1–3 — Amt Bützow-Land
  // =========================================================================
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Baumgarten', 'FF Baumgarten', 'Anhänger (einachsig)', '', '', 0, 0],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Baumgarten', 'FF Baumgarten', 'Anhänger (einachsig)', '', '', 0, 0, '2. Anhänger'],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Baumgarten', 'FF Baumgarten', 'MTW (MTF)', '', 'Flo. 009/01/19/01', 0, 0],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Baumgarten', 'FF Baumgarten', 'Schlauchboot', '', 'Flo. 009/01/79/01', 0, 0],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Baumgarten', 'FF Baumgarten', 'STA', '', '', 0, 0],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Baumgarten', 'FF Baumgarten', 'TSF-W', '', 'Flo. 009/01/48/01', 1000, 4],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Baumgarten', 'FF Katelbogen', 'TLF 16', '', 'Flo. 009/02/23/01', 2000, 4],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Baumgarten', 'FF Qualitz', 'TSF-W', '2021', 'Flo. 009/03/48/01', 1000, 4],

  ['amt-buetzow-land', 'Amt Bützow-Land', 'Bernitt', 'FF Bernitt', 'FwA Schlauch', '', '', 0, 0],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Bernitt', 'FF Bernitt', 'MTW (MTF)', '', 'Flo. 013/01/19/01', 0, 0],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Bernitt', 'FF Bernitt', 'TSF-W', '2000', 'Flo. 013/01/48/01', 750, 4],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Bernitt', 'FF Göllin', 'LF 8/6', '', 'Flo. 013/02/42/01', 600, 4],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Bernitt', 'FF Göllin', 'STA', '', '', 0, 0],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Bernitt', 'FF Moisall/Kurzen Trechow', 'TSF-W', '2015', 'Flo. 013/03/48/01', 800, 4],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Bernitt', 'FF Moisall/Kurzen Trechow', 'TSF-W', '2021', 'Flo. 013/04/48/01', 1000, 4],

  ['amt-buetzow-land', 'Amt Bützow-Land', 'Jürgenshagen', 'FF Jürgenshagen', 'FwA (sonst.)', '', '', 0, 0],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Jürgenshagen', 'FF Jürgenshagen', 'FwA (sonst.)', '1980', '', 400, 0],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Jürgenshagen', 'FF Jürgenshagen', 'HLF 10', '', 'Flo. 050/01/40/01', 1600, 4],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Jürgenshagen', 'FF Jürgenshagen', 'MTW (MTF)', '', '', 0, 0],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Jürgenshagen', 'FF Jürgenshagen', 'MTW (MTF)', '2001', 'Flo. 050/01/19/01', 0, 0],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Jürgenshagen', 'FF Jürgenshagen', 'STA', '2004', '', 0, 0],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Jürgenshagen', 'FF Klein Sien', 'FwA Rettungsboot', '2026', '', 0, 0],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Jürgenshagen', 'FF Klein Sien', 'MTW (MTF)', '2023', 'Flo. 050/02/19/01', 0, 0],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Jürgenshagen', 'FF Klein Sien', 'RTB 1', '', '', 0, 0],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Jürgenshagen', 'FF Klein Sien', 'TLF 4000', '2005', 'Flo. 050/02/24/01', 4000, 4],

  ['amt-buetzow-land', 'Amt Bützow-Land', 'Klein Belitz', 'FF Klein Belitz', 'MTW (MTF)', '1999', 'Flo. 053/01/19/01', 0, 0],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Klein Belitz', 'FF Klein Belitz', 'STA', '', '', 0, 0],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Klein Belitz', 'FF Klein Belitz', 'TSF-W', '2018', 'Flo. 053/01/48/01', 800, 4],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Klein Belitz', 'FF Passin', 'TSF-W', '', 'Flo. 053/02/48/01', 1000, 4],

  ['amt-buetzow-land', 'Amt Bützow-Land', 'Tarnow', 'FF Tarnow', 'ELW 1', '', 'Flo. 104/01/19/02', 0, 0],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Tarnow', 'FF Tarnow', 'FKH (Feldkochherd)', '', '', 0, 0],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Tarnow', 'FF Tarnow', 'LF 16-TS', '1994', 'Flo. 104/01/45/01', 0, 4],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Tarnow', 'FF Tarnow', 'LF 8', '', 'Flo. 104/01/41/01', 0, 4],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Tarnow', 'FF Tarnow', 'MTW (MTF)', '', 'Flo. 104/01/19/01', 0, 0],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Tarnow', 'FF Tarnow', 'STA', '', '', 0, 0],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Tarnow', 'FF Tarnow', 'TLF 4000', '2020', 'Flo. 104/01/24/01', 4000, 4],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Tarnow', 'FF Zernin', 'MTW (MTF)', '', 'Flo. 104/02/19/01', 0, 0],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Tarnow', 'FF Zernin', 'STA', '', '', 0, 0],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Tarnow', 'FF Zernin', 'STA', '', '', 0, 0, '2. STA'],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Tarnow', 'FF Zernin', 'TSF-W', '2016', 'Flo. 104/02/48/01', 800, 4],

  ['amt-buetzow-land', 'Amt Bützow-Land', 'Warnow', 'FF Lübzin', 'MTW (MTF)', '', 'Flo. 114/02/19/01', 0, 0],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Warnow', 'FF Lübzin', 'TSF-W', '2021', 'Flo. 114/02/48/01', 1000, 4],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Warnow', 'FF Rosenow', 'Anhänger (einachsig)', '', '', 0, 0],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Warnow', 'FF Rosenow', 'MTW (MTF)', '', 'Flo. 114/03/19/01', 0, 0],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Warnow', 'FF Rosenow', 'TSF-W', '', 'Flo. 114/03/48/01', 1000, 4],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Warnow', 'FF Warnow', 'LF 10', '2019', 'Flo. 114/01/42/01', 1600, 4],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Warnow', 'FF Warnow', 'MTW (MTF)', '', 'Flo. 114/01/19/01', 0, 0],

  ['amt-buetzow-land', 'Amt Bützow-Land', 'Bützow', 'FF Bützow', 'DLK 23-12', '2024', 'Flo. 020/01/33/01', 0, 2],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Bützow', 'FF Bützow', 'ELW 1', '2012', 'Flo. 020/01/11/01', 0, 0, 'Auch FüGr Amt Bützow-Land'],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Bützow', 'FF Bützow', 'FKH (Feldkochherd)', '1995', '', 0, 0],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Bützow', 'FF Bützow', 'FwA CO2', '', '', 0, 0],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Bützow', 'FF Bützow', 'FwA Öl', '1995', '', 0, 0],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Bützow', 'FF Bützow', 'FwA Rettungsboot', '', '', 0, 0],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Bützow', 'FF Bützow', 'GW-Dekon P', '1999', 'Flo. 020/01/94/01', 0, 0],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Bützow', 'FF Bützow', 'GW-Logistik', '2018', 'Flo. 020/01/59/01', 0, 4],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Bützow', 'FF Bützow', 'HLF 20/16', '2021', 'Flo. 020/01/43/01', 2000, 4],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Bützow', 'FF Bützow', 'MTW (MTF)', '2020', 'Flo. 020/01/19/02', 0, 0],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Bützow', 'FF Bützow', 'MTW (MTF)', '2020', 'Flo. 020/01/19/01', 0, 0],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Bützow', 'FF Bützow', 'RTB 1', '', 'Flo. 020/01/79/01', 0, 0],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Bützow', 'FF Bützow', 'RW 1', '1994', 'Flo. 020/01/51/01', 0, 0],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Bützow', 'FF Bützow', 'Schlauchboot', '', 'Flo. 020/01/79/03', 0, 0],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Bützow', 'FF Bützow', 'Schlauchboot', '', 'Flo. 020/01/79/02', 0, 0],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Bützow', 'FF Bützow', 'TLF 16/25', '2005', 'Flo. 020/01/23/01', 2900, 4],

  ['amt-buetzow-land', 'Amt Bützow-Land', 'Dreetz', 'FF Dreetz', 'FwA Schlauch', '2008', '', 0, 0],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Dreetz', 'FF Dreetz', 'TSF-W', '2017', 'Flo. 028/01/48/01', 800, 4],

  ['amt-buetzow-land', 'Amt Bützow-Land', 'Penzin', 'FF Penzin', 'TSF', '1996', 'Flo. 078/01/47/01', 0, 4],

  ['amt-buetzow-land', 'Amt Bützow-Land', 'Rühn', 'FF Rühn', 'MTW (MTF)', '', 'Flo. 089/01/19/01', 0, 0],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Rühn', 'FF Rühn', 'TSF-W', '', 'Flo. 089/01/48/01', 1000, 4],

  ['amt-buetzow-land', 'Amt Bützow-Land', 'Steinhagen', 'FF Steinhagen', 'FwA Schlauch', '', '', 0, 0],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Steinhagen', 'FF Steinhagen', 'FwA TS (TSA)', '', '', 0, 0],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Steinhagen', 'FF Steinhagen', 'MTW (MTF)', '2023', 'Flo. 101/01/19/01', 0, 0],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Steinhagen', 'FF Steinhagen', 'TSF-W', '2002', 'Flo. 101/01/48/01', 750, 4],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Steinhagen', 'FF Steinhagen', 'TSF-W', '2023', 'Flo. 101/02/48/01', 1000, 4],

  ['amt-buetzow-land', 'Amt Bützow-Land', 'Zepelin', 'FF Zepelin-Oettelin', 'STA', '', '', 0, 0],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Zepelin', 'FF Zepelin-Oettelin', 'TSF', '1990', 'Flo. 120/02/47/01', 0, 0],
  ['amt-buetzow-land', 'Amt Bützow-Land', 'Zepelin', 'FF Zepelin-Oettelin', 'TSF-W', '', 'Flo. 120/01/48/01', 750, 4],

  // =========================================================================
  // PAGE 3 — Amt Carbäk
  // =========================================================================
  ['amt-carbaek', 'Amt Carbäk', 'Broderstorf', 'FF Broderstorf', 'Anhänger (zweiachsig)', '2018', '', 0, 0],
  ['amt-carbaek', 'Amt Carbäk', 'Broderstorf', 'FF Broderstorf', 'ELW 1', '2009', 'Flo. 019/01/11/01', 0, 0],
  ['amt-carbaek', 'Amt Carbäk', 'Broderstorf', 'FF Broderstorf', 'HLF 20', '2014', 'Flo. 019/01/43/01', 2000, 4],
  ['amt-carbaek', 'Amt Carbäk', 'Broderstorf', 'FF Broderstorf', 'MTW (MTF)', '2021', 'Flo. 019/01/19/01', 0, 0],
  ['amt-carbaek', 'Amt Carbäk', 'Broderstorf', 'FF Broderstorf', 'TLF 3000', '2021', 'Flo. 019/01/23/01', 3000, 4],

  ['amt-carbaek', 'Amt Carbäk', 'Poppendorf', 'FF Poppendorf', 'Anhänger (einachsig)', '2010', '', 0, 0],
  ['amt-carbaek', 'Amt Carbäk', 'Poppendorf', 'FF Poppendorf', 'LF 10', '2018', 'Flo. 081/01/42/01', 1720, 4],
  ['amt-carbaek', 'Amt Carbäk', 'Poppendorf', 'FF Poppendorf', 'MTW (MTF)', '2009', 'Flo. 081/01/19/01', 0, 0],

  ['amt-carbaek', 'Amt Carbäk', 'Roggentin', 'FF Roggentin', 'LF 8', '2006', 'Flo. 087/01/41/01', 0, 0],
  ['amt-carbaek', 'Amt Carbäk', 'Roggentin', 'FF Roggentin', 'MTW (MTF)', '2023', 'Flo. 087/01/19/01', 0, 0],
  ['amt-carbaek', 'Amt Carbäk', 'Roggentin', 'FF Roggentin', 'TLF 16/25', '1998', 'Flo. 087/01/23/01', 2400, 4],

  ['amt-carbaek', 'Amt Carbäk', 'Thulendorf', 'FF Thulendorf', 'Anhänger (einachsig)', '2012', '', 0, 0],
  ['amt-carbaek', 'Amt Carbäk', 'Thulendorf', 'FF Thulendorf', 'LF 10', '', '', 2000, 4],
  ['amt-carbaek', 'Amt Carbäk', 'Thulendorf', 'FF Thulendorf', 'LF 10/6', '2005', 'Flo. 108/01/42/01', 1000, 4],
  ['amt-carbaek', 'Amt Carbäk', 'Thulendorf', 'FF Thulendorf', 'MTW (MTF)', '', 'Flo. 108/01/19/01', 0, 0],

  // =========================================================================
  // PAGE 3 — Amt Gnoien
  // =========================================================================
  ['amt-gnoien', 'Amt Gnoien', 'Altkalen', 'FF Altkalen', 'FwA Schlauch', '', '', 0, 0],
  ['amt-gnoien', 'Amt Gnoien', 'Altkalen', 'FF Altkalen', 'LF 10/6', '', 'Flo. 004/01/42/01', 1000, 4],
  ['amt-gnoien', 'Amt Gnoien', 'Altkalen', 'FF Kämmerich', 'TSF', '1997', 'Flo. 004/02/47/01', 0, 4],

  ['amt-gnoien', 'Amt Gnoien', 'Gnoien', 'FF Dölitz', 'MTW (MTF)', '', 'Flo. 035/02/19/01', 0, 0],
  ['amt-gnoien', 'Amt Gnoien', 'Gnoien', 'FF Dölitz', 'TSF-W', '2022', 'Flo. 035/02/48/01', 1000, 4],
  ['amt-gnoien', 'Amt Gnoien', 'Gnoien', 'FF Gnoien', 'Anhänger (zweiachsig)', '2007', '', 0, 0],
  ['amt-gnoien', 'Amt Gnoien', 'Gnoien', 'FF Gnoien', 'DLK 23-12', '2024', 'Flo. 035/01/33/01', 0, 2],
  ['amt-gnoien', 'Amt Gnoien', 'Gnoien', 'FF Gnoien', 'ELW 1', '2010', 'Flo. 035/01/11/01', 0, 0],
  ['amt-gnoien', 'Amt Gnoien', 'Gnoien', 'FF Gnoien', 'FwA Logistik', '2001', '', 0, 0],
  ['amt-gnoien', 'Amt Gnoien', 'Gnoien', 'FF Gnoien', 'FwA Schaummittel', '', '', 0, 0],
  ['amt-gnoien', 'Amt Gnoien', 'Gnoien', 'FF Gnoien', 'FwA Technische Hilfeleistung', '', '', 0, 0],
  ['amt-gnoien', 'Amt Gnoien', 'Gnoien', 'FF Gnoien', 'GW-Dekon P', '1999', 'Flo. 035/01/94/01', 0, 0],
  ['amt-gnoien', 'Amt Gnoien', 'Gnoien', 'FF Gnoien', 'LF 16-TS', '1990', 'Flo. 035/01/45/01', 0, 0],
  ['amt-gnoien', 'Amt Gnoien', 'Gnoien', 'FF Gnoien', 'LF 20', '2024', 'Flo. 035/01/44/01', 2600, 4],
  ['amt-gnoien', 'Amt Gnoien', 'Gnoien', 'FF Gnoien', 'MTW (MTF)', '1996', 'Flo. 035/01/19/01', 0, 0],
  ['amt-gnoien', 'Amt Gnoien', 'Gnoien', 'FF Gnoien', 'MTW (MTF)', '2004', 'Flo. 035/01/19/02', 0, 0],
  ['amt-gnoien', 'Amt Gnoien', 'Gnoien', 'FF Gnoien', 'STA', '', '', 0, 0],
  ['amt-gnoien', 'Amt Gnoien', 'Gnoien', 'FF Gnoien', 'TLF 16/25', '2004', 'Flo. 035/01/23/01', 3000, 6],

  ['amt-gnoien', 'Amt Gnoien', 'Walkendorf', 'FF Boddin', 'LF 8', '', 'Flo. 111/02/41/01', 375, 4],
  ['amt-gnoien', 'Amt Gnoien', 'Walkendorf', 'FF Boddin', 'MTW (MTF)', '', 'Flo. 102/02/19/01', 0, 0],
  ['amt-gnoien', 'Amt Gnoien', 'Walkendorf', 'FF Boddin', 'TSF-W', '', 'Flo. 111/02/48/01', 1000, 4],
  ['amt-gnoien', 'Amt Gnoien', 'Walkendorf', 'FF Dalwitz', 'FwA TS (TSA)', '', '', 0, 0],
  ['amt-gnoien', 'Amt Gnoien', 'Walkendorf', 'FF Dalwitz', 'LF 16/12', '1999', 'Flo. 111/01/44/01', 1600, 4],
  ['amt-gnoien', 'Amt Gnoien', 'Walkendorf', 'FF Dalwitz', 'STA', '', '', 0, 0],
  ['amt-gnoien', 'Amt Gnoien', 'Walkendorf', 'FF Dalwitz', 'TSF', '', 'Flo. 111/03/47/01', 0, 4],
  ['amt-gnoien', 'Amt Gnoien', 'Walkendorf', 'FF Dalwitz', 'TSF-W', '', 'Flo. 111/01/48/01', 1000, 4],

  ['amt-gnoien', 'Amt Gnoien', 'Behren-Lübchin', 'FF Behren-Lübchin', 'LF 16/12', '', 'Flo. 010/02/44/01', 1600, 4],
  ['amt-gnoien', 'Amt Gnoien', 'Behren-Lübchin', 'FF Behren-Lübchin', 'LF 8/6', '1996', 'Flo. 010/01/42/01', 600, 4],
  ['amt-gnoien', 'Amt Gnoien', 'Behren-Lübchin', 'FF Behren-Lübchin', 'MTW (MTF)', '', 'Flo. 010/01/19/01', 0, 0],

  ['amt-gnoien', 'Amt Gnoien', 'Finkenthal', 'FF Finkenthal', 'TSF-W', '', 'Flo. 031/01/48/01', 1000, 4],

  // =========================================================================
  // PAGE 3–4 — Amt Güstrow-Land
  // =========================================================================
  ['amt-guestrow-land', 'Amt Güstrow-Land', 'Gülzow-Prüzen', 'FF Gülzow', 'MTW (MTF)', '', 'Flo. 042/01/19/01', 0, 0],
  ['amt-guestrow-land', 'Amt Güstrow-Land', 'Gülzow-Prüzen', 'FF Gülzow', 'TSF-W', '', 'Flo. 042/01/48/01', 1000, 4],
  ['amt-guestrow-land', 'Amt Güstrow-Land', 'Gülzow-Prüzen', 'FF Karcheez', 'HLF 10/6', '2002', 'Flo. 042/02/40/01', 640, 4],
  ['amt-guestrow-land', 'Amt Güstrow-Land', 'Gülzow-Prüzen', 'FF Karcheez', 'LF 16-TS', '1968', '', 0, 4],
  ['amt-guestrow-land', 'Amt Güstrow-Land', 'Gülzow-Prüzen', 'FF Karcheez', 'LF 20', '2024', 'Flo. 042/02/44/01', 2600, 4],
  ['amt-guestrow-land', 'Amt Güstrow-Land', 'Gülzow-Prüzen', 'FF Karcheez', 'MTW (MTF)', '2011', 'Flo. 042/02/19/01', 0, 0],

  ['amt-guestrow-land', 'Amt Güstrow-Land', 'Mühl Rosin', 'FF Bölkow', 'MTW (MTF)', '2019', 'Flo. 073/01/19/01', 0, 0],
  ['amt-guestrow-land', 'Amt Güstrow-Land', 'Mühl Rosin', 'FF Bölkow', 'TSF-W', '2022', 'Flo. 073/01/48/01', 1000, 4],

  ['amt-guestrow-land', 'Amt Güstrow-Land', 'Glasewitz', 'FF Glasewitz', 'FwA TS (TSA)', '', '', 0, 0],
  ['amt-guestrow-land', 'Amt Güstrow-Land', 'Glasewitz', 'FF Glasewitz', 'MTW (MTF)', '', 'Flo. 033/01/19/01', 0, 0],
  ['amt-guestrow-land', 'Amt Güstrow-Land', 'Glasewitz', 'FF Glasewitz', 'TSF-W', '1998', 'Flo. 033/01/48/01', 500, 4],

  ['amt-guestrow-land', 'Amt Güstrow-Land', 'Groß Schwiesow', 'FF Groß Schwiesow', 'TSF-W', '2023', 'Flo. 039/01/48/01', 1000, 4],
  ['amt-guestrow-land', 'Amt Güstrow-Land', 'Gutow', 'FF Gutow', 'TSF-W', '', 'Flo. 044/01/48/01', 1000, 4],

  ['amt-guestrow-land', 'Amt Güstrow-Land', 'Klein Upahl', 'FF Klein Upahl', 'FwA TS (TSA)', '1979', '', 0, 0],
  ['amt-guestrow-land', 'Amt Güstrow-Land', 'Klein Upahl', 'FF Klein Upahl', 'MTW (MTF)', '2007', 'Flo. 055/01/19/01', 0, 0],
  ['amt-guestrow-land', 'Amt Güstrow-Land', 'Klein Upahl', 'FF Klein Upahl', 'TSF-W', '', 'Flo. 055/01/48/01', 1000, 4],

  ['amt-guestrow-land', 'Amt Güstrow-Land', 'Kuhs', 'FF Kuhs', 'FwA Schlauch', '', '', 0, 0],
  ['amt-guestrow-land', 'Amt Güstrow-Land', 'Kuhs', 'FF Kuhs', 'MTW (MTF)', '2007', 'Flo. 061/01/19/01', 0, 0],
  ['amt-guestrow-land', 'Amt Güstrow-Land', 'Kuhs', 'FF Kuhs', 'TSF-W', '2023', 'Flo. 061/01/48/01', 1000, 4],

  ['amt-guestrow-land', 'Amt Güstrow-Land', 'Lohmen', 'FF Lohmen', 'LF 8/6', '1996', 'Flo. 067/01/42/01', 620, 4],
  ['amt-guestrow-land', 'Amt Güstrow-Land', 'Lohmen', 'FF Lohmen', 'MTW (MTF)', '1997', 'Flo. 067/01/19/01', 0, 0],

  ['amt-guestrow-land', 'Amt Güstrow-Land', 'Lüssow', 'FF Lüssow/Karow', 'ELW 1', '2003', 'Flo. 043/03/11/01', 0, 0, 'Auch FüGr Amt Güstrow-Land'],
  ['amt-guestrow-land', 'Amt Güstrow-Land', 'Lüssow', 'FF Lüssow/Karow', 'FwA TS (TSA)', '', '', 0, 0],
  ['amt-guestrow-land', 'Amt Güstrow-Land', 'Lüssow', 'FF Lüssow/Karow', 'LF 10', '2010', 'Flo. 069/02/42/01', 1001, 4],
  ['amt-guestrow-land', 'Amt Güstrow-Land', 'Lüssow', 'FF Lüssow/Karow', 'LF 20', '2025', 'Flo. 069/02/44/01', 2400, 4],
  ['amt-guestrow-land', 'Amt Güstrow-Land', 'Lüssow', 'FF Lüssow/Karow', 'MTW (MTF)', '2019', 'Flo. 069/01/19/01', 0, 0],

  ['amt-guestrow-land', 'Amt Güstrow-Land', 'Mistorf', 'FF Mistorf/Goldewin', 'FwA TS (TSA)', '', '', 0, 0],
  ['amt-guestrow-land', 'Amt Güstrow-Land', 'Mistorf', 'FF Mistorf/Goldewin', 'MTW (MTF)', '', 'Flo. 071/01/19/01', 0, 0],
  ['amt-guestrow-land', 'Amt Güstrow-Land', 'Mistorf', 'FF Mistorf/Goldewin', 'TSF-W', '', 'Flo. 071/01/48/01', 1000, 4],

  ['amt-guestrow-land', 'Amt Güstrow-Land', 'Plaaz', 'FF Plaaz', 'Anhänger (zweiachsig)', '', '', 0, 0],
  ['amt-guestrow-land', 'Amt Güstrow-Land', 'Plaaz', 'FF Plaaz', 'MTW (MTF)', '', 'Flo. 079/01/19/01', 0, 0],
  ['amt-guestrow-land', 'Amt Güstrow-Land', 'Plaaz', 'FF Plaaz', 'sonstige KFZ', '', '', 0, 0],
  ['amt-guestrow-land', 'Amt Güstrow-Land', 'Plaaz', 'FF Plaaz', 'TLF 16/25', '1992', '', 2400, 4],
  ['amt-guestrow-land', 'Amt Güstrow-Land', 'Plaaz', 'FF Plaaz', 'TLF 16/25', '1999', 'Flo. 079/01/23/01', 3000, 4],
  ['amt-guestrow-land', 'Amt Güstrow-Land', 'Plaaz', 'FF Plaaz', 'TSF-W', '2006', 'Flo. 079/02/48/01', 500, 4],

  ['amt-guestrow-land', 'Amt Güstrow-Land', 'Reimershagen', 'FF Reimershagen', 'KTLF', '', 'Flo. 084/01/25/01', 750, 4],
  ['amt-guestrow-land', 'Amt Güstrow-Land', 'Reimershagen', 'FF Reimershagen', 'STA', '', '', 0, 0],

  ['amt-guestrow-land', 'Amt Güstrow-Land', 'Sarmstorf', 'FF Sarmstorf', 'Anhänger (einachsig)', '', '', 0, 0],
  ['amt-guestrow-land', 'Amt Güstrow-Land', 'Sarmstorf', 'FF Sarmstorf', 'FwA Schlauch', '1974', '', 0, 0],
  ['amt-guestrow-land', 'Amt Güstrow-Land', 'Sarmstorf', 'FF Sarmstorf', 'MTW (MTF)', '', 'Flo. 092/01/19/01', 0, 0],
  ['amt-guestrow-land', 'Amt Güstrow-Land', 'Sarmstorf', 'FF Sarmstorf', 'TSF-W', '2018', 'Flo. 092/01/48/01', 900, 4],

  ['amt-guestrow-land', 'Amt Güstrow-Land', 'Zehna', 'FF Zehna', 'FwA TS (TSA)', '', '', 0, 0],
  ['amt-guestrow-land', 'Amt Güstrow-Land', 'Zehna', 'FF Zehna', 'TLF 16/25', '1991', 'Flo. 119/01/23/01', 2800, 4],

  // =========================================================================
  // PAGE 4–5 — Amt Krakow am See
  // =========================================================================
  ['amt-krakow-am-see', 'Amt Krakow am See', 'Krakow am See', 'FF Bellin', 'Anhänger (einachsig)', '1988', '', 0, 0],
  ['amt-krakow-am-see', 'Amt Krakow am See', 'Krakow am See', 'FF Bellin', 'FwA Schlauch', '', '', 0, 0],
  ['amt-krakow-am-see', 'Amt Krakow am See', 'Krakow am See', 'FF Bellin', 'MTW (MTF)', '', 'Flo. 056/01/19/01', 0, 0],
  ['amt-krakow-am-see', 'Amt Krakow am See', 'Krakow am See', 'FF Bellin', 'TSF-W', '2000', 'Flo. 056/01/48/01', 750, 4],

  ['amt-krakow-am-see', 'Amt Krakow am See', 'Krakow am See', 'FF Charlottenthal', 'Anhänger (einachsig)', '1997', '', 0, 0],
  ['amt-krakow-am-see', 'Amt Krakow am See', 'Krakow am See', 'FF Charlottenthal', 'FKH (Feldkochherd)', '', '', 0, 0],
  ['amt-krakow-am-see', 'Amt Krakow am See', 'Krakow am See', 'FF Charlottenthal', 'MLF', '2017', 'Flo. 056/02/48/01', 1000, 4],
  ['amt-krakow-am-see', 'Amt Krakow am See', 'Krakow am See', 'FF Charlottenthal', 'MTW (MTF)', '2022', 'Flo. 056/02/19/01', 0, 0, 'Auch FüGr Amt Krakow am See'],

  ['amt-krakow-am-see', 'Amt Krakow am See', 'Krakow am See', 'FF Krakow am See', 'DLK 23-12', '2025', 'Flo. 056/03/33/01', 0, 2],
  ['amt-krakow-am-see', 'Amt Krakow am See', 'Krakow am See', 'FF Krakow am See', 'ELW 1', '1998', 'Flo. 056/03/11/01', 0, 0, 'Auch FüGr Amt Krakow am See'],
  ['amt-krakow-am-see', 'Amt Krakow am See', 'Krakow am See', 'FF Krakow am See', 'FwA Öl', '', '', 0, 0],
  ['amt-krakow-am-see', 'Amt Krakow am See', 'Krakow am See', 'FF Krakow am See', 'FwA Öl', '', '', 0, 0, '2. FwA Öl'],
  ['amt-krakow-am-see', 'Amt Krakow am See', 'Krakow am See', 'FF Krakow am See', 'FwA Rettungsboot', '', '', 0, 0],
  ['amt-krakow-am-see', 'Amt Krakow am See', 'Krakow am See', 'FF Krakow am See', 'FwA Rettungsboot', '2022', '', 0, 0],
  ['amt-krakow-am-see', 'Amt Krakow am See', 'Krakow am See', 'FF Krakow am See', 'GW-G 2', '2023', 'Flo. 056/03/54/01', 0, 6],
  ['amt-krakow-am-see', 'Amt Krakow am See', 'Krakow am See', 'FF Krakow am See', 'GW-Logistik', '2024', 'Flo. 056/03/59/01', 0, 0],
  ['amt-krakow-am-see', 'Amt Krakow am See', 'Krakow am See', 'FF Krakow am See', 'HLF 20', '2019', 'Flo. 056/03/43/01', 2000, 4],
  ['amt-krakow-am-see', 'Amt Krakow am See', 'Krakow am See', 'FF Krakow am See', 'LF 20', '', 'Flo. 056/03/44/01', 2600, 4],
  ['amt-krakow-am-see', 'Amt Krakow am See', 'Krakow am See', 'FF Krakow am See', 'MTW (MTF)', '2026', 'Flo. 056/03/19/01', 0, 0],
  ['amt-krakow-am-see', 'Amt Krakow am See', 'Krakow am See', 'FF Krakow am See', 'RTB 2', '', 'Flo. 056/03/79/01', 0, 0],
  ['amt-krakow-am-see', 'Amt Krakow am See', 'Krakow am See', 'FF Krakow am See', 'Schlauchboot', '', '', 0, 0],

  ['amt-krakow-am-see', 'Amt Krakow am See', 'Lalendorf', 'FF Gremmelin', 'FwA Schlauch', '', '', 0, 0],
  ['amt-krakow-am-see', 'Amt Krakow am See', 'Lalendorf', 'FF Gremmelin', 'MTW (MTF)', '2020', 'Flo. 063/01/19/01', 0, 0],
  ['amt-krakow-am-see', 'Amt Krakow am See', 'Lalendorf', 'FF Gremmelin', 'TSF-W', '2003', 'Flo. 063/01/48/01', 500, 4],

  ['amt-krakow-am-see', 'Amt Krakow am See', 'Lalendorf', 'FF Lalendorf', 'FwA Schlauch', '', '', 0, 0],
  ['amt-krakow-am-see', 'Amt Krakow am See', 'Lalendorf', 'FF Lalendorf', 'LF 8/6', '1995', 'Flo. 063/02/42/01', 600, 4],
  ['amt-krakow-am-see', 'Amt Krakow am See', 'Lalendorf', 'FF Lalendorf', 'MTW (MTF)', '2014', 'Flo. 063/02/19/01', 0, 0, 'Auch FüGr Amt Krakow am See'],
  ['amt-krakow-am-see', 'Amt Krakow am See', 'Lalendorf', 'FF Lalendorf', 'TLF-W M-V', '2022', 'Flo. 063/02/26/01', 4480, 2],

  ['amt-krakow-am-see', 'Amt Krakow am See', 'Lalendorf', 'FF Langhagen', 'Anhänger (einachsig)', '', '', 0, 0],
  ['amt-krakow-am-see', 'Amt Krakow am See', 'Lalendorf', 'FF Langhagen', 'LF 16/12', '1998', 'Flo. 063/04/44/01', 1600, 4],
  ['amt-krakow-am-see', 'Amt Krakow am See', 'Lalendorf', 'FF Langhagen', 'MTW (MTF)', '2016', 'Flo. 063/04/19/01', 0, 0, 'Auch FüGr Amt Krakow am See'],
  ['amt-krakow-am-see', 'Amt Krakow am See', 'Lalendorf', 'FF Langhagen', 'TLF 4000', '2014', 'Flo. 063/04/24/01', 4000, 2],

  ['amt-krakow-am-see', 'Amt Krakow am See', 'Lalendorf', 'FF Niegleve/Wattmannshagen', 'Anhänger (einachsig)', '', '', 0, 0],
  ['amt-krakow-am-see', 'Amt Krakow am See', 'Lalendorf', 'FF Niegleve/Wattmannshagen', 'FwA Schlauch', '', '', 0, 0],
  ['amt-krakow-am-see', 'Amt Krakow am See', 'Lalendorf', 'FF Niegleve/Wattmannshagen', 'FwA TS (TSA)', '', '', 0, 0],
  ['amt-krakow-am-see', 'Amt Krakow am See', 'Lalendorf', 'FF Niegleve/Wattmannshagen', 'LF 16/12', '1996', '', 1600, 0],
  ['amt-krakow-am-see', 'Amt Krakow am See', 'Lalendorf', 'FF Niegleve/Wattmannshagen', 'LF 20', '2007', 'Flo. 063/03/44/01', 2400, 4],
  ['amt-krakow-am-see', 'Amt Krakow am See', 'Lalendorf', 'FF Niegleve/Wattmannshagen', 'MTW (MTF)', '2016', 'Flo. 063/03/19/01', 0, 0, 'Auch FüGr Amt Krakow am See'],
  ['amt-krakow-am-see', 'Amt Krakow am See', 'Lalendorf', 'FF Niegleve/Wattmannshagen', 'MTW (MTF)', '2011', 'Flo. 063/03/19/02', 0, 0, 'Auch FüGr Amt Krakow am See'],
  ['amt-krakow-am-see', 'Amt Krakow am See', 'Lalendorf', 'FF Niegleve/Wattmannshagen', 'RTB 1', '', '', 0, 0],

  ['amt-krakow-am-see', 'Amt Krakow am See', 'Dobbin-Linstow', 'FF Dobbin/Linstow', 'Anhänger (einachsig)', '2016', '', 0, 0],
  ['amt-krakow-am-see', 'Amt Krakow am See', 'Dobbin-Linstow', 'FF Dobbin/Linstow', 'STA', '', '', 0, 0],
  ['amt-krakow-am-see', 'Amt Krakow am See', 'Dobbin-Linstow', 'FF Dobbin/Linstow', 'TSF-W', '2002', 'Flo. 026/01/48/01', 750, 4],
  ['amt-krakow-am-see', 'Amt Krakow am See', 'Dobbin-Linstow', 'FF Dobbin/Linstow', 'TSF-W', '', 'Flo. 026/02/48/01', 1000, 4],

  ['amt-krakow-am-see', 'Amt Krakow am See', 'Hoppenrade', 'FF Hoppenrade/Koppelow', 'FwA TS (TSA)', '', '', 0, 0],
  ['amt-krakow-am-see', 'Amt Krakow am See', 'Hoppenrade', 'FF Hoppenrade/Koppelow', 'LF 16/12', '2001', 'Flo. 048/01/44/01', 1600, 4],
  ['amt-krakow-am-see', 'Amt Krakow am See', 'Hoppenrade', 'FF Hoppenrade/Koppelow', 'MTW (MTF)', '2014', 'Flo. 048/01/19/01', 0, 0, 'Auch FüGr Amt Krakow am See'],
  ['amt-krakow-am-see', 'Amt Krakow am See', 'Hoppenrade', 'FF Hoppenrade/Koppelow', 'TLF 3000', '2025', 'Flo. 048/01/23/01', 3500, 2],

  ['amt-krakow-am-see', 'Amt Krakow am See', 'Kuchelmiß', 'FF Kuchelmiß', 'FwA Technische Hilfeleistung', '', '', 0, 0],
  ['amt-krakow-am-see', 'Amt Krakow am See', 'Kuchelmiß', 'FF Kuchelmiß', 'HLF 20', '', 'Flo. 059/01/43/01', 2000, 4],
  ['amt-krakow-am-see', 'Amt Krakow am See', 'Kuchelmiß', 'FF Kuchelmiß', 'MTW', '2026', 'Flo. 059/01/19/01', 0, 0, 'Auch FüGr Amt Krakow am See'],
  ['amt-krakow-am-see', 'Amt Krakow am See', 'Kuchelmiß', 'FF Kuchelmiß', 'MTW (MTF)', '2001', '', 0, 0, 'Auch FüGr Amt Krakow am See'],
  ['amt-krakow-am-see', 'Amt Krakow am See', 'Kuchelmiß', 'FF Kuchelmiß', 'RTB 1', '', '', 0, 0],

  ['amt-krakow-am-see', 'Amt Krakow am See', 'Amt Krakow am See', 'FüGr Amt Krakow am See', 'MTW (MTF)', '', '', 0, 0],
  ['amt-krakow-am-see', 'Amt Krakow am See', 'Amt Krakow am See', 'FüGr Amt Krakow am See', 'MZF', '', '', 0, 0],

  // =========================================================================
  // PAGE 5–6 — Amt Laage
  // =========================================================================
  ['amt-laage', 'Amt Laage', 'Laage', 'FF Diekhof', 'KdoW', '2020', 'Flo. 062/05/10/01', 0, 0],
  ['amt-laage', 'Amt Laage', 'Laage', 'FF Diekhof', 'LF 10/6', '2002', 'Flo. 062/05/42/01', 1000, 4],
  ['amt-laage', 'Amt Laage', 'Laage', 'FF Diekhof', 'TLF 3000', '2018', 'Flo. 062/05/23/01', 3000, 4],

  ['amt-laage', 'Amt Laage', 'Laage', 'FF Kritzkow', 'CBRN-ErkW', '', 'Flo. 062/01/91/01', 0, 4],
  ['amt-laage', 'Amt Laage', 'Laage', 'FF Kritzkow', 'FwA Technische Hilfeleistung', '2007', '', 0, 0],
  ['amt-laage', 'Amt Laage', 'Laage', 'FF Kritzkow', 'HLF 10/6', '2010', 'Flo. 062/01/40/01', 1200, 4],
  ['amt-laage', 'Amt Laage', 'Laage', 'FF Kritzkow', 'MTW (MTF)', '', 'Flo. 062/01/19/01', 0, 0],
  ['amt-laage', 'Amt Laage', 'Laage', 'FF Kritzkow', 'TSF-W', '1999', 'Flo. 062/01/48/01', 1000, 4],

  ['amt-laage', 'Amt Laage', 'Laage', 'FF Liessow', 'Anhänger (einachsig)', '2021', '', 0, 0],
  ['amt-laage', 'Amt Laage', 'Laage', 'FF Liessow', 'MLF', '2019', 'Flo. 062/03/48/01', 1000, 4],
  ['amt-laage', 'Amt Laage', 'Laage', 'FF Liessow', 'MTW (MTF)', '2026', 'Flo. 062/03/19/01', 0, 0],
  ['amt-laage', 'Amt Laage', 'Laage', 'FF Liessow', 'STA', '', '', 0, 0],

  ['amt-laage', 'Amt Laage', 'Laage', 'FF Stadt Laage', 'Anhänger (zweiachsig)', '2010', '', 0, 0],
  ['amt-laage', 'Amt Laage', 'Laage', 'FF Stadt Laage', 'DLK 18-12', '2003', 'Flo. 062/02/32/01', 0, 2],
  ['amt-laage', 'Amt Laage', 'Laage', 'FF Stadt Laage', 'ELW 1', '1998', 'Flo. 062/02/11/01', 0, 0],
  ['amt-laage', 'Amt Laage', 'Laage', 'FF Stadt Laage', 'FKH (Feldkochherd)', '', '', 0, 0],
  ['amt-laage', 'Amt Laage', 'Laage', 'FF Stadt Laage', 'HLF 20', '2021', 'Flo. 062/02/43/01', 2000, 4],
  ['amt-laage', 'Amt Laage', 'Laage', 'FF Stadt Laage', 'MTW (MTF)', '2018', 'Flo. 062/02/19/01', 0, 0],
  ['amt-laage', 'Amt Laage', 'Laage', 'FF Stadt Laage', 'TLF 16/25', '1995', 'Flo. 062/02/23/01', 2400, 4],

  ['amt-laage', 'Amt Laage', 'Wardow', 'FF Teschow', 'FwA Schlauch', '', '', 0, 0],
  ['amt-laage', 'Amt Laage', 'Wardow', 'FF Teschow', 'MTW (MTF)', '1991', 'Flo. 112/02/19/01', 0, 0],
  ['amt-laage', 'Amt Laage', 'Wardow', 'FF Teschow', 'TSF-W', '1996', 'Flo. 112/02/48/01', 500, 4],

  ['amt-laage', 'Amt Laage', 'Wardow', 'FF Wardow', 'LF 16/12', '2002', 'Flo. 112/03/44/01', 2000, 4],
  ['amt-laage', 'Amt Laage', 'Wardow', 'FF Wardow', 'LF 8/6', '2000', 'Flo. 112/01/42/01', 600, 4],
  ['amt-laage', 'Amt Laage', 'Wardow', 'FF Wardow', 'MTW (MTF)', '2001', 'Flo. 112/03/19/01', 0, 0],

  ['amt-laage', 'Amt Laage', 'Dolgen am See', 'FF Dolgen am See', 'Anhänger (einachsig)', '', '', 0, 0],
  ['amt-laage', 'Amt Laage', 'Dolgen am See', 'FF Dolgen am See', 'LF 10', '', 'Flo. 027/01/42/01', 2000, 4],
  ['amt-laage', 'Amt Laage', 'Dolgen am See', 'FF Dolgen am See', 'TSF-W', '2022', 'Flo. 027/02/48/01', 1000, 4],
  ['amt-laage', 'Amt Laage', 'Dolgen am See', 'FF Dolgen am See', 'TSF-W', '2002', 'Flo. 027/01/48/01', 700, 4],

  ['amt-laage', 'Amt Laage', 'Hohen Sprenz', 'FF Hohen Sprenz', 'MTW (MTF)', '', 'Flo. 046/01/19/01', 0, 0],
  ['amt-laage', 'Amt Laage', 'Hohen Sprenz', 'FF Hohen Sprenz', 'TSF-W', '2001', 'Flo. 046/01/48/01', 500, 4],

  // =========================================================================
  // PAGE 6–7 — Amt Mecklenburgische Schweiz
  // =========================================================================
  ['amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'Dahmen', 'FF Dahmen', 'MTW', '', '', 0, 0],
  ['amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'Dahmen', 'FF Dahmen', 'TSF-W', '', 'Flo. 023/01/48/01', 1000, 4],
  ['amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'Dahmen', 'FF Großen Luckow', 'TSF-W', '', 'Flo. 023/02/48/01', 750, 4],

  ['amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'Prebberede', 'FF Prebberede', 'FwA TS (TSA)', '', '', 0, 0],
  ['amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'Prebberede', 'FF Prebberede', 'LF 8/6', '1988', 'Flo. 082/01/42/01', 500, 4],
  ['amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'Prebberede', 'FF Prebberede', 'MTW', '', '', 0, 0],
  ['amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'Prebberede', 'FF Prebberede', 'MTW (MTF)', '2001', 'Flo. 082/01/19/01', 0, 0],
  ['amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'Prebberede', 'FF Schwiessel', 'LF 8/6', '1990', 'Flo. 082/02/42/01', 600, 4],

  ['amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'Alt Sührkow', 'FF Alt Sührkow', 'ELW 1', '2015', 'Flo. 003/01/11/01', 0, 0],
  ['amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'Alt Sührkow', 'FF Alt Sührkow', 'FwA Schlauch', '1981', '', 0, 0],
  ['amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'Alt Sührkow', 'FF Alt Sührkow', 'TSF-W', '2022', 'Flo. 003/01/48/01', 1000, 4],

  ['amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'Dalkendorf', 'FF Dalkendorf', 'FwA Schlauch', '', '', 0, 0],
  ['amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'Dalkendorf', 'FF Dalkendorf', 'MTW (MTF)', '', 'Flo. 024/01/19/01', 0, 0],
  ['amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'Dalkendorf', 'FF Dalkendorf', 'TSF-W', '2005', 'Flo. 024/01/48/01', 800, 4],

  ['amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'Warnkenhagen', 'FF Gottin', 'FwA TS (TSA)', '', '', 0, 0],
  ['amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'Warnkenhagen', 'FF Gottin', 'TSF-W', '', 'Flo. 113/01/48/01', 1000, 4],

  ['amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'Groß Roge', 'FF Groß Roge', 'MTW (MTF)', '2012', 'Flo. 038/01/19/01', 0, 0],
  ['amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'Groß Roge', 'FF Groß Roge', 'STA', '1990', '', 0, 0],
  ['amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'Groß Roge', 'FF Groß Roge', 'TSF-W', '', 'Flo. 038/01/48/01', 1000, 4],

  ['amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'Groß Wokern', 'FF Groß Wokern', 'Anhänger (einachsig)', '', '', 0, 0],
  ['amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'Groß Wokern', 'FF Groß Wokern', 'ELW 1', '', 'Flo. 040/01/11/01', 0, 0],
  ['amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'Groß Wokern', 'FF Groß Wokern', 'FKH (Feldkochherd)', '', '', 0, 0],
  ['amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'Groß Wokern', 'FF Groß Wokern', 'FwA Schlauch', '', '', 0, 0],
  ['amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'Groß Wokern', 'FF Groß Wokern', 'LF 20', '2019', 'Flo. 040/01/44/01', 2000, 4],
  ['amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'Groß Wokern', 'FF Groß Wokern', 'TSF-W', '2008', 'Flo. 040/01/48/01', 1000, 4],

  ['amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'Groß Wüstenfelde', 'FF Groß Wüstenfelde', 'LF 16/12', '', 'Flo. 041/01/44/01', 1200, 4],
  ['amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'Groß Wüstenfelde', 'FF Groß Wüstenfelde', 'MTW (MTF)', '1991', 'Flo. 041/02/19/01', 0, 0],
  ['amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'Groß Wüstenfelde', 'FF Groß Wüstenfelde', 'MZF', '2024', 'Flo. 041/01/19/01', 0, 0],
  ['amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'Groß Wüstenfelde', 'FF Groß Wüstenfelde', 'STA', '', '', 0, 0],
  ['amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'Groß Wüstenfelde', 'FF Groß Wüstenfelde', 'TLF 16/25', '1991', 'Flo. 041/01/23/01', 2800, 4],
  ['amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'Groß Wüstenfelde', 'FF Groß Wüstenfelde', 'TSF-W', '2002', 'Flo. 041/02/48/01', 750, 4],

  ['amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'Hohen Demzin', 'FF Hohen Demzin', 'LF 8/6', '2002', 'Flo. 045/01/42/01', 600, 4],
  ['amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'Hohen Demzin', 'FF Hohen Demzin', 'MTW (MTF)', '2018', 'Flo. 045/01/19/01', 0, 0],
  ['amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'Hohen Demzin', 'FF Hohen Demzin', 'TLF 3000', '', 'Flo. 045/01/23/01', 3500, 2],

  ['amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'Jördenstorf', 'FF Jördenstorf', 'FwA Schlauch', '', '', 0, 0],
  ['amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'Jördenstorf', 'FF Jördenstorf', 'LF 16-TS', '1990', 'Flo. 049/01/45/01', 0, 4],
  ['amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'Jördenstorf', 'FF Jördenstorf', 'MTW (MTF)', '', 'Flo. 049/01/19/01', 0, 0],
  ['amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'Jördenstorf', 'FF Jördenstorf', 'TLF 16/25', '1999', 'Flo. 049/01/23/01', 2400, 4],

  ['amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'Lelkendorf', 'FF Lelkendorf', 'Anhänger (einachsig)', '', '', 0, 0],
  ['amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'Lelkendorf', 'FF Lelkendorf', 'FwA Schlauch', '', '', 0, 0],
  ['amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'Lelkendorf', 'FF Lelkendorf', 'MTW (MTF)', '', 'Flo. 066/01/19/01', 0, 0],
  ['amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'Lelkendorf', 'FF Lelkendorf', 'TSF-W', '2007', 'Flo. 066/01/48/01', 800, 4],

  ['amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'Schorssow', 'FF Schorssow', 'MZB', '', 'Flo. 094/02/79/01', 0, 0],
  ['amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'Schorssow', 'FF Schorssow', 'STA', '1987', '', 0, 0],
  ['amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'Schorssow', 'FF Schorssow', 'TSF-W', '', 'Flo. 094/02/48/01', 1000, 4],
  ['amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'Schorssow', 'FF Schorssow', 'TSF-W', '2022', 'Flo. 094/01/48/01', 1000, 4],

  ['amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'Schwasdorf', 'FF Schwasdorf', 'LF 16/12', '2000', 'Flo. 096/02/44/01', 1680, 4],
  ['amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'Schwasdorf', 'FF Schwasdorf', 'LF 16/12', '1998', 'Flo. 096/01/44/01', 1600, 4],
  ['amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'Schwasdorf', 'FF Schwasdorf', 'STA', '', '', 0, 0],

  ['amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'Sukow-Levitzow', 'FF Sukow-Levitzow', 'FwA TS (TSA)', '', '', 0, 0],
  ['amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'Sukow-Levitzow', 'FF Sukow-Levitzow', 'MTW (MTF)', '2002', 'Flo. 103/01/19/01', 0, 0],
  ['amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'Sukow-Levitzow', 'FF Sukow-Levitzow', 'TSF', '1996', 'Flo. 103/02/47/01', 0, 4],
  ['amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'Sukow-Levitzow', 'FF Sukow-Levitzow', 'TSF-W', '', 'Flo. 103/01/48/01', 1000, 4],

  ['amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'Thürkow', 'FF Thürkow', 'MTW (MTF)', '2014', 'Flo. 109/01/19/01', 0, 0],
  ['amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'Thürkow', 'FF Thürkow', 'TSF-W', '2004', 'Flo. 109/01/48/01', 650, 4],

  ['amt-mecklenburgische-schweiz', 'Amt Mecklenburgische Schweiz', 'Amt Mecklenburgische Schweiz', 'FüGr Amt Mecklenburgische Schweiz', 'ELW 1', '2023', 'Flo. 106/02/11/01', 0, 0],

  // =========================================================================
  // PAGE 7 — Amt Neubukow-Salzhaff
  // =========================================================================
  ['amt-neubukow-salzhaff', 'Amt Neubukow-Salzhaff', 'Am Salzhaff', 'FF Pepelow', 'FwA Rettungsboot', '', '', 0, 0],
  ['amt-neubukow-salzhaff', 'Amt Neubukow-Salzhaff', 'Am Salzhaff', 'FF Pepelow', 'MTW (MTF)', '', 'Flo. 005/01/19/01', 0, 0],
  ['amt-neubukow-salzhaff', 'Amt Neubukow-Salzhaff', 'Am Salzhaff', 'FF Pepelow', 'MZB', '', 'Flo. 005/01/79/01', 0, 0],
  ['amt-neubukow-salzhaff', 'Amt Neubukow-Salzhaff', 'Am Salzhaff', 'FF Pepelow', 'STA', '', '', 0, 0],
  ['amt-neubukow-salzhaff', 'Amt Neubukow-Salzhaff', 'Am Salzhaff', 'FF Pepelow', 'TLF 16', '', '', 2000, 4],
  ['amt-neubukow-salzhaff', 'Amt Neubukow-Salzhaff', 'Am Salzhaff', 'FF Pepelow', 'TSF-W', '', 'Flo. 005/01/48/01', 500, 4],

  ['amt-neubukow-salzhaff', 'Amt Neubukow-Salzhaff', 'Am Salzhaff', 'FF Rakow', 'MTW (MTF)', '', 'Flo. 005/02/19/01', 0, 0],
  ['amt-neubukow-salzhaff', 'Amt Neubukow-Salzhaff', 'Am Salzhaff', 'FF Rakow', 'STA', '', '', 0, 0],
  ['amt-neubukow-salzhaff', 'Amt Neubukow-Salzhaff', 'Am Salzhaff', 'FF Rakow', 'TLF 16/25', '1995', 'Flo. 005/02/23/01', 2400, 4],
  ['amt-neubukow-salzhaff', 'Amt Neubukow-Salzhaff', 'Am Salzhaff', 'FF Rakow', 'TLF 16/25', '', '', 0, 0, '2. TLF 16/25'],

  ['amt-neubukow-salzhaff', 'Amt Neubukow-Salzhaff', 'Biendorf', 'FF Biendorf', 'TSF-W', '', 'Flo. 014/01/48/01', 1000, 4],
  ['amt-neubukow-salzhaff', 'Amt Neubukow-Salzhaff', 'Biendorf', 'FF Westenbrügge', 'Anhänger (einachsig)', '', '', 0, 0],
  ['amt-neubukow-salzhaff', 'Amt Neubukow-Salzhaff', 'Biendorf', 'FF Westenbrügge', 'LF 10', '2021', 'Flo. 014/02/42/01', 1200, 4],
  ['amt-neubukow-salzhaff', 'Amt Neubukow-Salzhaff', 'Biendorf', 'FF Westenbrügge', 'MTW (MTF)', '2006', 'Flo. 014/02/19/01', 0, 0],

  ['amt-neubukow-salzhaff', 'Amt Neubukow-Salzhaff', 'Alt Bukow', 'FF Alt Bukow', 'MZF', '', 'Flo. 002/01/19/01', 0, 0],
  ['amt-neubukow-salzhaff', 'Amt Neubukow-Salzhaff', 'Alt Bukow', 'FF Alt Bukow', 'TSF-W', '', 'Flo. 002/01/48/01', 750, 4],

  ['amt-neubukow-salzhaff', 'Amt Neubukow-Salzhaff', 'Bastorf', 'FF Bastorf', 'FwA Schlauch', '2025', '', 0, 0],
  ['amt-neubukow-salzhaff', 'Amt Neubukow-Salzhaff', 'Bastorf', 'FF Bastorf', 'LF 10', '2026', 'Flo. 008/01/42/01', 2000, 4],
  ['amt-neubukow-salzhaff', 'Amt Neubukow-Salzhaff', 'Bastorf', 'FF Bastorf', 'MTW (MTF)', '2021', 'Flo. 008/01/19/01', 0, 0],

  ['amt-neubukow-salzhaff', 'Amt Neubukow-Salzhaff', 'Carinerland', 'FF Carinerland', 'FwA TS (TSA)', '', '', 0, 0],
  ['amt-neubukow-salzhaff', 'Amt Neubukow-Salzhaff', 'Carinerland', 'FF Carinerland', 'LF 16/12', '', 'Flo. 022/02/44/01', 2100, 4],
  ['amt-neubukow-salzhaff', 'Amt Neubukow-Salzhaff', 'Carinerland', 'FF Carinerland', 'MTW (MTF)', '2011', 'Flo. 022/02/19/01', 0, 0],
  ['amt-neubukow-salzhaff', 'Amt Neubukow-Salzhaff', 'Carinerland', 'FF Carinerland', 'TLF 16/25', '', '', 2800, 4],
  ['amt-neubukow-salzhaff', 'Amt Neubukow-Salzhaff', 'Carinerland', 'FF Carinerland', 'TSF-W', '2003', 'Flo. 022/02/48/01', 500, 4],
  ['amt-neubukow-salzhaff', 'Amt Neubukow-Salzhaff', 'Carinerland', 'FF Carinerland', 'TSF-W', '', '', 500, 4],
  ['amt-neubukow-salzhaff', 'Amt Neubukow-Salzhaff', 'Carinerland', 'FF Carinerland', 'TSF-W', '', 'Flo. 022/01/48/01', 1000, 4],

  ['amt-neubukow-salzhaff', 'Amt Neubukow-Salzhaff', 'Rerik', 'FF Rerik', 'Anhänger (zweiachsig)', '1995', '', 0, 0],
  ['amt-neubukow-salzhaff', 'Amt Neubukow-Salzhaff', 'Rerik', 'FF Rerik', 'ELW 1', '2016', 'Flo. 085/01/11/01', 0, 0, 'Auch FüGr Amt Neubukow-Salzhaff'],
  ['amt-neubukow-salzhaff', 'Amt Neubukow-Salzhaff', 'Rerik', 'FF Rerik', 'FwA Rettungsboot', '2020', '', 0, 0],
  ['amt-neubukow-salzhaff', 'Amt Neubukow-Salzhaff', 'Rerik', 'FF Rerik', 'HLF 20/16', '2010', 'Flo. 085/01/43/01', 1600, 4],
  ['amt-neubukow-salzhaff', 'Amt Neubukow-Salzhaff', 'Rerik', 'FF Rerik', 'LF 8/6', '1997', 'Flo. 085/01/42/01', 600, 6],
  ['amt-neubukow-salzhaff', 'Amt Neubukow-Salzhaff', 'Rerik', 'FF Rerik', 'MTW (MTF)', '2015', 'Flo. 085/01/19/01', 0, 0],
  ['amt-neubukow-salzhaff', 'Amt Neubukow-Salzhaff', 'Rerik', 'FF Rerik', 'MZB', '2020', 'Flo. 085/01/79/01', 0, 0],
  ['amt-neubukow-salzhaff', 'Amt Neubukow-Salzhaff', 'Rerik', 'FF Rerik', 'Quad', '2022', '', 0, 0],
  ['amt-neubukow-salzhaff', 'Amt Neubukow-Salzhaff', 'Rerik', 'FF Rerik', 'TLF 3000', '2025', 'Flo. 085/01/23/01', 3048, 4],

  // =========================================================================
  // PAGE 7–8 — Amt Rostocker Heide
  // =========================================================================
  ['amt-rostocker-heide', 'Amt Rostocker Heide', 'Bentwisch', 'FF Bentwisch', 'Anhänger (einachsig)', '2011', '', 0, 0],
  ['amt-rostocker-heide', 'Amt Rostocker Heide', 'Bentwisch', 'FF Bentwisch', 'DLK 23-12', '2013', 'Flo. 012/01/33/01', 0, 2],
  ['amt-rostocker-heide', 'Amt Rostocker Heide', 'Bentwisch', 'FF Bentwisch', 'ELW 1', '2008', 'Flo. 012/01/11/01', 0, 0],
  ['amt-rostocker-heide', 'Amt Rostocker Heide', 'Bentwisch', 'FF Bentwisch', 'FwA Schlauch', '', '', 0, 0],
  ['amt-rostocker-heide', 'Amt Rostocker Heide', 'Bentwisch', 'FF Bentwisch', 'FwA TS (TSA)', '2011', '', 0, 0],
  ['amt-rostocker-heide', 'Amt Rostocker Heide', 'Bentwisch', 'FF Bentwisch', 'LF 16/12', '2004', 'Flo. 012/01/44/01', 1600, 4],
  ['amt-rostocker-heide', 'Amt Rostocker Heide', 'Bentwisch', 'FF Bentwisch', 'MTW (MTF)', '2011', 'Flo. 012/01/19/01', 0, 0],
  ['amt-rostocker-heide', 'Amt Rostocker Heide', 'Bentwisch', 'FF Bentwisch', 'TLF 16/25', '1998', 'Flo. 012/01/23/02', 2400, 4],
  ['amt-rostocker-heide', 'Amt Rostocker Heide', 'Bentwisch', 'FF Bentwisch', 'TLF 3000', '2022', 'Flo. 012/01/23/01', 3000, 4],

  ['amt-rostocker-heide', 'Amt Rostocker Heide', 'Bentwisch', 'FF Klein Kussewitz', 'Anhänger (zweiachsig)', '2011', '', 0, 0],
  ['amt-rostocker-heide', 'Amt Rostocker Heide', 'Bentwisch', 'FF Klein Kussewitz', 'MTW (MTF)', '2015', 'Flo. 012/02/19/01', 0, 0],
  ['amt-rostocker-heide', 'Amt Rostocker Heide', 'Bentwisch', 'FF Klein Kussewitz', 'STA', '1972', '', 0, 0],
  ['amt-rostocker-heide', 'Amt Rostocker Heide', 'Bentwisch', 'FF Klein Kussewitz', 'TSF-W', '1995', 'Flo. 012/02/48/01', 500, 4],

  ['amt-rostocker-heide', 'Amt Rostocker Heide', 'Blankenhagen', 'FF Blankenhagen', 'Anhänger (einachsig)', '2010', '', 0, 0],
  ['amt-rostocker-heide', 'Amt Rostocker Heide', 'Blankenhagen', 'FF Blankenhagen', 'FwA TS (TSA)', '2011', '', 0, 0],
  ['amt-rostocker-heide', 'Amt Rostocker Heide', 'Blankenhagen', 'FF Blankenhagen', 'MTW (MTF)', '2017', 'Flo. 015/01/19/01', 0, 0],
  ['amt-rostocker-heide', 'Amt Rostocker Heide', 'Blankenhagen', 'FF Blankenhagen', 'TLF 16/25', '2004', 'Flo. 015/01/23/01', 2700, 6],

  ['amt-rostocker-heide', 'Amt Rostocker Heide', 'Gelbensande', 'FF Gelbensande', 'Anhänger (zweiachsig)', '2023', '', 0, 0],
  ['amt-rostocker-heide', 'Amt Rostocker Heide', 'Gelbensande', 'FF Gelbensande', 'Anhänger (zweiachsig)', '', '', 0, 0, '2. Anhänger'],
  ['amt-rostocker-heide', 'Amt Rostocker Heide', 'Gelbensande', 'FF Gelbensande', 'HLF 20', '', 'Flo. 032/01/43/01', 2000, 4],
  ['amt-rostocker-heide', 'Amt Rostocker Heide', 'Gelbensande', 'FF Gelbensande', 'MTW (MTF)', '2013', 'Flo. 032/01/19/01', 0, 0],

  ['amt-rostocker-heide', 'Amt Rostocker Heide', 'Mönchhagen', 'FF Mönchhagen', 'LF 10', '2025', 'Flo. 072/01/42/01', 1500, 4],
  ['amt-rostocker-heide', 'Amt Rostocker Heide', 'Mönchhagen', 'FF Mönchhagen', 'MTW (MTF)', '2011', 'Flo. 072/01/19/01', 0, 0],

  ['amt-rostocker-heide', 'Amt Rostocker Heide', 'Rövershagen', 'FF Rövershagen', 'Anhänger (zweiachsig)', '', '', 0, 0],
  ['amt-rostocker-heide', 'Amt Rostocker Heide', 'Rövershagen', 'FF Rövershagen', 'Anhänger (zweiachsig)', '', '', 0, 0, '2. Anhänger'],
  ['amt-rostocker-heide', 'Amt Rostocker Heide', 'Rövershagen', 'FF Rövershagen', 'LF 16/12', '2003', 'Flo. 088/01/44/01', 1900, 4],
  ['amt-rostocker-heide', 'Amt Rostocker Heide', 'Rövershagen', 'FF Rövershagen', 'LF 20/16', '2007', 'Flo. 088/01/44/02', 2000, 4],
  ['amt-rostocker-heide', 'Amt Rostocker Heide', 'Rövershagen', 'FF Rövershagen', 'MTW (MTF)', '2018', 'Flo. 088/01/19/01', 0, 0],

  // =========================================================================
  // PAGE 8 — Amt Schwaan
  // =========================================================================
  ['amt-schwaan', 'Amt Schwaan', 'Schwaan', 'FF Letschow/Hof Tatschow', 'LF 10/6', '2008', 'Flo. 095/02/42/01', 1000, 5],
  ['amt-schwaan', 'Amt Schwaan', 'Schwaan', 'FF Letschow/Hof Tatschow', 'STA', '', 'Flo. 095/02/42/01', 0, 0, 'Anhänger an LF 10/6'],

  ['amt-schwaan', 'Amt Schwaan', 'Schwaan', 'FF Schwaan', 'Anhänger (einachsig)', '', '', 0, 0],
  ['amt-schwaan', 'Amt Schwaan', 'Schwaan', 'FF Schwaan', 'ELW 1', '2016', 'Flo. 095/01/11/01', 0, 0, 'Auch FüGr Amt Schwaan'],
  ['amt-schwaan', 'Amt Schwaan', 'Schwaan', 'FF Schwaan', 'First Responder', '2002', 'Flo. 095/01/80/01', 0, 0],
  ['amt-schwaan', 'Amt Schwaan', 'Schwaan', 'FF Schwaan', 'FwA JF', '2019', '', 0, 0],
  ['amt-schwaan', 'Amt Schwaan', 'Schwaan', 'FF Schwaan', 'FwA Öl', '', '', 0, 0],
  ['amt-schwaan', 'Amt Schwaan', 'Schwaan', 'FF Schwaan', 'FwA Rettungsboot', '2019', '', 0, 0],
  ['amt-schwaan', 'Amt Schwaan', 'Schwaan', 'FF Schwaan', 'HLF 20/16', '2012', 'Flo. 095/01/43/01', 2000, 4],
  ['amt-schwaan', 'Amt Schwaan', 'Schwaan', 'FF Schwaan', 'LF 16-TS', '1992', 'Flo. 095/01/45/01', 0, 0],
  ['amt-schwaan', 'Amt Schwaan', 'Schwaan', 'FF Schwaan', 'LF 20', '2025', 'Flo. 095/01/44/01', 2600, 4],
  ['amt-schwaan', 'Amt Schwaan', 'Schwaan', 'FF Schwaan', 'MTW', '2026', 'Flo. 095/01/19/02', 0, 0],
  ['amt-schwaan', 'Amt Schwaan', 'Schwaan', 'FF Schwaan', 'MTW (MTF)', '2005', 'Flo. 095/01/19/01', 0, 0],
  ['amt-schwaan', 'Amt Schwaan', 'Schwaan', 'FF Schwaan', 'MZB', '', '', 0, 0],
  ['amt-schwaan', 'Amt Schwaan', 'Schwaan', 'FF Schwaan', 'Ölwehr-Bootstrailer', '1997', '', 0, 0],
  ['amt-schwaan', 'Amt Schwaan', 'Schwaan', 'FF Schwaan', 'RTB 1', '2019', '', 0, 0],
  ['amt-schwaan', 'Amt Schwaan', 'Schwaan', 'FF Schwaan', 'Schlauchboot', '', '', 0, 0],

  ['amt-schwaan', 'Amt Schwaan', 'Benitz', 'FF Benitz', 'TSF-W', '2000', 'Flo. 011/01/48/01', 750, 4],

  ['amt-schwaan', 'Amt Schwaan', 'Bröbberow', 'FF Bröbberow/Gr. Grenz', 'MTW (MTF)', '', 'Flo. 018/01/19/01', 0, 0],
  ['amt-schwaan', 'Amt Schwaan', 'Bröbberow', 'FF Bröbberow/Gr. Grenz', 'TSF-W', '1997', 'Flo. 018/01/48/01', 1000, 4],

  ['amt-schwaan', 'Amt Schwaan', 'Kassow', 'FF Kassow', 'MTW (MTF)', '2010', 'Flo. 051/01/19/01', 0, 0],
  ['amt-schwaan', 'Amt Schwaan', 'Kassow', 'FF Kassow', 'STA', '', '', 0, 0],
  ['amt-schwaan', 'Amt Schwaan', 'Kassow', 'FF Kassow', 'TSF-W', '2017', 'Flo. 051/01/48/01', 820, 4],

  ['amt-schwaan', 'Amt Schwaan', 'Rukieten', 'FF Rukieten', 'FwA Schlauch', '', '', 0, 0],
  ['amt-schwaan', 'Amt Schwaan', 'Rukieten', 'FF Rukieten', 'MTW (MTF)', '2009', 'Flo. 090/01/19/01', 0, 0],
  ['amt-schwaan', 'Amt Schwaan', 'Rukieten', 'FF Rukieten', 'TSF-W', '', 'Flo. 090/01/48/01', 1000, 4],

  ['amt-schwaan', 'Amt Schwaan', 'Vorbeck', 'FF Vorbeck', 'MTW (MTF)', '2017', 'Flo. 110/01/19/01', 0, 0],
  ['amt-schwaan', 'Amt Schwaan', 'Vorbeck', 'FF Vorbeck', 'STA', '', '', 0, 0],
  ['amt-schwaan', 'Amt Schwaan', 'Vorbeck', 'FF Vorbeck', 'TSF-W', '2018', 'Flo. 110/01/48/01', 800, 4],

  ['amt-schwaan', 'Amt Schwaan', 'Wiendorf', 'FF Wiendorf', 'FwA Schlauch', '', '', 0, 0],
  ['amt-schwaan', 'Amt Schwaan', 'Wiendorf', 'FF Wiendorf', 'MTW (MTF)', '2011', 'Flo. 116/01/19/01', 0, 0],
  ['amt-schwaan', 'Amt Schwaan', 'Wiendorf', 'FF Wiendorf', 'TSF-W', '2022', 'Flo. 116/01/48/01', 1000, 4],
  ['amt-schwaan', 'Amt Schwaan', 'Wiendorf', 'FF Wiendorf', 'TSF-W', '2000', 'Flo. 116/01/48/02', 750, 0],

  // =========================================================================
  // PAGE 8–9 — Amt Tessin
  // =========================================================================
  ['amt-tessin', 'Amt Tessin', 'Cammin', 'FF Cammin', 'Anhänger (einachsig)', '', '', 0, 0],
  ['amt-tessin', 'Amt Tessin', 'Cammin', 'FF Cammin', 'ELW 1', '2017', 'Flo. 021/01/11/01', 0, 0],
  ['amt-tessin', 'Amt Tessin', 'Cammin', 'FF Cammin', 'FwA Schlauch', '2018', '', 0, 0],
  ['amt-tessin', 'Amt Tessin', 'Cammin', 'FF Cammin', 'LF 10', '2014', 'Flo. 021/01/42/01', 2000, 4],
  ['amt-tessin', 'Amt Tessin', 'Cammin', 'FF Cammin', 'MTW (MTF)', '1999', 'Flo. 021/01/19/01', 0, 0],
  ['amt-tessin', 'Amt Tessin', 'Cammin', 'FF Cammin', 'TSF-W', '2004', 'Flo. 021/02/48/01', 800, 4],

  ['amt-tessin', 'Amt Tessin', 'Gnewitz', 'FF Gnewitz', 'Anhänger (einachsig)', '', '', 0, 0],
  ['amt-tessin', 'Amt Tessin', 'Gnewitz', 'FF Gnewitz', 'STA', '', '', 0, 0],
  ['amt-tessin', 'Amt Tessin', 'Gnewitz', 'FF Gnewitz', 'TSF-W', '2021', 'Flo. 034/01/48/01', 1000, 4],

  ['amt-tessin', 'Amt Tessin', 'Grammow', 'FF Grammow', 'LF 16/12', '1993', 'Flo. 037/01/44/01', 1200, 4],
  ['amt-tessin', 'Amt Tessin', 'Nustrow', 'FF Nustrow', 'TSF-W', '2022', 'Flo. 076/01/48/01', 1000, 4],

  ['amt-tessin', 'Amt Tessin', 'Selpin', 'FF Selpin', 'LF 16/12', '1987', 'Flo. 097/01/44/01', 2000, 4],
  ['amt-tessin', 'Amt Tessin', 'Selpin', 'FF Selpin', 'MTW (MTF)', '2022', 'Flo. 097/01/19/01', 0, 0],
  ['amt-tessin', 'Amt Tessin', 'Selpin', 'FF Selpin', 'STA', '1979', '', 0, 0],

  ['amt-tessin', 'Amt Tessin', 'Tessin', 'FF Tessin', 'Anhänger (einachsig)', '', '', 0, 0],
  ['amt-tessin', 'Amt Tessin', 'Tessin', 'FF Tessin', 'DLK 23-12', '1989', '', 0, 2],
  ['amt-tessin', 'Amt Tessin', 'Tessin', 'FF Tessin', 'DLK 23-12', '1998', 'Flo. 105/01/33/01', 0, 2],
  ['amt-tessin', 'Amt Tessin', 'Tessin', 'FF Tessin', 'ELW 1', '2001', 'Flo. 105/01/11/01', 0, 0],
  ['amt-tessin', 'Amt Tessin', 'Tessin', 'FF Tessin', 'FwA TS (TSA)', '1989', '', 0, 0],
  ['amt-tessin', 'Amt Tessin', 'Tessin', 'FF Tessin', 'LF 20', '2016', 'Flo. 105/01/44/01', 2000, 4],
  ['amt-tessin', 'Amt Tessin', 'Tessin', 'FF Tessin', 'MTW (MTF)', '2012', 'Flo. 105/01/19/01', 0, 0],
  ['amt-tessin', 'Amt Tessin', 'Tessin', 'FF Tessin', 'TLF 16/25', '1995', 'Flo. 105/01/23/01', 2500, 4],

  ['amt-tessin', 'Amt Tessin', 'Thelkow', 'FF Thelkow', 'FwA Schlauch', '', '', 0, 0],
  ['amt-tessin', 'Amt Tessin', 'Thelkow', 'FF Thelkow', 'LF 10/6', '2004', 'Flo. 107/01/42/01', 1000, 6],
  ['amt-tessin', 'Amt Tessin', 'Thelkow', 'FF Thelkow', 'TLF 16/25', '1981', '', 2300, 0],
  ['amt-tessin', 'Amt Tessin', 'Thelkow', 'FF Thelkow', 'TLF 16/25', '', 'Flo. 107/01/23/01', 2500, 4],

  ['amt-tessin', 'Amt Tessin', 'Zarnewanz', 'FF Zarnewanz', 'FwA Schlauch', '', '', 0, 0],
  ['amt-tessin', 'Amt Tessin', 'Zarnewanz', 'FF Zarnewanz', 'LF 16/12', '1992', 'Flo. 118/01/44/01', 1600, 4],
  ['amt-tessin', 'Amt Tessin', 'Zarnewanz', 'FF Zarnewanz', 'MTW (MTF)', '', 'Flo. 118/01/19/01', 0, 0],

  // =========================================================================
  // PAGE 9 — Amt Warnow-West
  // =========================================================================
  ['amt-warnow-west', 'Amt Warnow-West', 'Kritzmow', 'FF Kritzmow', 'MTW (MTF)', '2016', 'Flo. 057/01/19/01', 0, 0, 'Auch FüGr Amt Warnow-West'],
  ['amt-warnow-west', 'Amt Warnow-West', 'Kritzmow', 'FF Kritzmow', 'TLF 16/25', '2000', 'Flo. 057/01/23/01', 2500, 4],

  ['amt-warnow-west', 'Amt Warnow-West', 'Kritzmow', 'FF Schwaß', 'Anhänger (einachsig)', '2016', '', 0, 0],
  ['amt-warnow-west', 'Amt Warnow-West', 'Kritzmow', 'FF Schwaß', 'FwA Schlauch', '', '', 0, 0],
  ['amt-warnow-west', 'Amt Warnow-West', 'Kritzmow', 'FF Schwaß', 'LF 16/12', '1993', 'Flo. 057/02/44/01', 2600, 4],
  ['amt-warnow-west', 'Amt Warnow-West', 'Kritzmow', 'FF Schwaß', 'MTW (MTF)', '2020', 'Flo. 057/02/19/01', 0, 0],
  ['amt-warnow-west', 'Amt Warnow-West', 'Kritzmow', 'FF Schwaß', 'TLF 3000', '', 'Flo. 057/02/23/01', 3500, 2],

  ['amt-warnow-west', 'Amt Warnow-West', 'Elmenhorst/Lichtenhagen', 'FF Elmenhorst', 'FwA (sonst.)', '2017', '', 0, 4],
  ['amt-warnow-west', 'Amt Warnow-West', 'Elmenhorst/Lichtenhagen', 'FF Elmenhorst', 'GW-Logistik', '', 'Flo. 030/01/59/01', 600, 0],
  ['amt-warnow-west', 'Amt Warnow-West', 'Elmenhorst/Lichtenhagen', 'FF Elmenhorst', 'HLF 20', '2022', 'Flo. 030/01/43/01', 2000, 4],
  ['amt-warnow-west', 'Amt Warnow-West', 'Elmenhorst/Lichtenhagen', 'FF Elmenhorst', 'LF 20', '', 'Flo. 030/01/44/01', 2000, 4],
  ['amt-warnow-west', 'Amt Warnow-West', 'Elmenhorst/Lichtenhagen', 'FF Elmenhorst', 'MTW (MTF)', '2020', 'Flo. 030/01/19/02', 0, 0],
  ['amt-warnow-west', 'Amt Warnow-West', 'Elmenhorst/Lichtenhagen', 'FF Elmenhorst', 'MTW (MTF)', '2019', 'Flo. 030/01/19/01', 0, 0],

  ['amt-warnow-west', 'Amt Warnow-West', 'Lambrechtshagen', 'FF Lambrechtshagen', 'Anhänger (einachsig)', '2002', '', 0, 0],
  ['amt-warnow-west', 'Amt Warnow-West', 'Lambrechtshagen', 'FF Lambrechtshagen', 'ELW 1', '2012', 'Flo. 064/01/11/01', 0, 0, 'Auch FüGr Amt Warnow-West'],
  ['amt-warnow-west', 'Amt Warnow-West', 'Lambrechtshagen', 'FF Lambrechtshagen', 'LF 20/16', '2010', 'Flo. 064/01/44/01', 2000, 4],
  ['amt-warnow-west', 'Amt Warnow-West', 'Lambrechtshagen', 'FF Lambrechtshagen', 'TLF 16/25', '2000', 'Flo. 064/01/23/01', 2500, 4],

  ['amt-warnow-west', 'Amt Warnow-West', 'Papendorf', 'FF Papendorf', 'HLF 10', '2021', 'Flo. 077/01/40/01', 1700, 4],
  ['amt-warnow-west', 'Amt Warnow-West', 'Papendorf', 'FF Papendorf', 'MTW', '2026', 'Flo. 077/01/19/01', 0, 0, 'Auch FüGr Amt Warnow-West'],
  ['amt-warnow-west', 'Amt Warnow-West', 'Papendorf', 'FF Papendorf', 'TLF 3000', '2025', 'Flo. 077/01/23/01', 3500, 2],

  ['amt-warnow-west', 'Amt Warnow-West', 'Pölchow', 'FF Pölchow', 'Anhänger (zweiachsig)', '2006', '', 0, 0],
  ['amt-warnow-west', 'Amt Warnow-West', 'Pölchow', 'FF Pölchow', 'FwA Schlauch', '', '', 0, 0],
  ['amt-warnow-west', 'Amt Warnow-West', 'Pölchow', 'FF Pölchow', 'GTLF', '2009', 'Flo. 080/01/29/01', 14000, 2],
  ['amt-warnow-west', 'Amt Warnow-West', 'Pölchow', 'FF Pölchow', 'LF 20', '2025', 'Flo. 080/01/44/01', 2500, 4],
  ['amt-warnow-west', 'Amt Warnow-West', 'Pölchow', 'FF Pölchow', 'MTW (MTF)', '2013', 'Flo. 080/01/19/01', 0, 0, 'Auch FüGr Amt Warnow-West'],
  ['amt-warnow-west', 'Amt Warnow-West', 'Pölchow', 'FF Pölchow', 'TSF-W', '2000', 'Flo. 080/01/48/01', 750, 4],

  ['amt-warnow-west', 'Amt Warnow-West', 'Stäbelow', 'FF Stäbelow', 'Anhänger (einachsig)', '', '', 0, 0],
  ['amt-warnow-west', 'Amt Warnow-West', 'Stäbelow', 'FF Stäbelow', 'FwA Schlauch', '', '', 0, 0],
  ['amt-warnow-west', 'Amt Warnow-West', 'Stäbelow', 'FF Stäbelow', 'LF 8/6', '', 'Flo. 098/01/42/01', 600, 4],
  ['amt-warnow-west', 'Amt Warnow-West', 'Stäbelow', 'FF Stäbelow', 'MTW (MTF)', '', 'Flo. 098/01/19/01', 0, 0, 'Auch FüGr Amt Warnow-West'],
  ['amt-warnow-west', 'Amt Warnow-West', 'Stäbelow', 'FF Stäbelow', 'TLF 3000', '', 'Flo. 057/02/23/01', 3500, 2],

  ['amt-warnow-west', 'Amt Warnow-West', 'Ziesendorf', 'FF Ziesendorf', 'Anhänger (zweiachsig)', '1999', '', 0, 0],
  ['amt-warnow-west', 'Amt Warnow-West', 'Ziesendorf', 'FF Ziesendorf', 'FwA (sonst.)', '1975', '', 0, 0],
  ['amt-warnow-west', 'Amt Warnow-West', 'Ziesendorf', 'FF Ziesendorf', 'HLF 20', '', 'Flo. 121/01/43/01', 2000, 4],
  ['amt-warnow-west', 'Amt Warnow-West', 'Ziesendorf', 'FF Ziesendorf', 'LF 8/6', '1999', 'Flo. 121/01/42/01', 600, 4],
  ['amt-warnow-west', 'Amt Warnow-West', 'Ziesendorf', 'FF Ziesendorf', 'MTW (MTF)', '2015', 'Flo. 121/01/19/01', 0, 2, 'Auch FüGr Amt Warnow-West'],
  ['amt-warnow-west', 'Amt Warnow-West', 'Ziesendorf', 'FF Ziesendorf', 'STA', '1979', '', 0, 0],

  // =========================================================================
  // PAGE 10 — Gemeinde Dummerstorf
  // =========================================================================
  ['gemeinde-dummerstorf', 'Gemeinde Dummerstorf', 'Dummerstorf', 'FF Damm/Reez', 'Anhänger (einachsig)', '', '', 0, 0],
  ['gemeinde-dummerstorf', 'Gemeinde Dummerstorf', 'Dummerstorf', 'FF Damm/Reez', 'FwA TS (TSA)', '', '', 0, 0],
  ['gemeinde-dummerstorf', 'Gemeinde Dummerstorf', 'Dummerstorf', 'FF Damm/Reez', 'KLF', '', 'Flo. 029/04/49/01', 0, 0],
  ['gemeinde-dummerstorf', 'Gemeinde Dummerstorf', 'Dummerstorf', 'FF Damm/Reez', 'STA', '', '', 0, 0],
  ['gemeinde-dummerstorf', 'Gemeinde Dummerstorf', 'Dummerstorf', 'FF Damm/Reez', 'TSF-W', '', 'Flo. 029/04/48/01', 1000, 4],

  ['gemeinde-dummerstorf', 'Gemeinde Dummerstorf', 'Dummerstorf', 'FF Dummerstorf', 'DLK 23-12', '2024', 'Flo. 029/01/33/01', 0, 2],
  ['gemeinde-dummerstorf', 'Gemeinde Dummerstorf', 'Dummerstorf', 'FF Dummerstorf', 'ELW 1', '', 'Flo. 029/01/11/01', 0, 0],
  ['gemeinde-dummerstorf', 'Gemeinde Dummerstorf', 'Dummerstorf', 'FF Dummerstorf', 'FKH (Feldkochherd)', '1988', '', 0, 0],
  ['gemeinde-dummerstorf', 'Gemeinde Dummerstorf', 'Dummerstorf', 'FF Dummerstorf', 'HLF 20', '', 'Flo. 029/01/43/01', 2200, 6],

  ['gemeinde-dummerstorf', 'Gemeinde Dummerstorf', 'Dummerstorf', 'FF Göldenitz', 'Anhänger (zweiachsig)', '2006', '', 0, 0],
  ['gemeinde-dummerstorf', 'Gemeinde Dummerstorf', 'Dummerstorf', 'FF Göldenitz', 'MTW (MTF)', '', 'Flo. 029/05/19/01', 0, 0],
  ['gemeinde-dummerstorf', 'Gemeinde Dummerstorf', 'Dummerstorf', 'FF Göldenitz', 'STA', '', '', 0, 0],
  ['gemeinde-dummerstorf', 'Gemeinde Dummerstorf', 'Dummerstorf', 'FF Göldenitz', 'TSF-W', '', 'Flo. 029/05/48/01', 600, 4],

  ['gemeinde-dummerstorf', 'Gemeinde Dummerstorf', 'Dummerstorf', 'FF Groß Potrems', 'Anhänger (einachsig)', '2002', '', 0, 0],
  ['gemeinde-dummerstorf', 'Gemeinde Dummerstorf', 'Dummerstorf', 'FF Groß Potrems', 'TSF-W', '2016', 'Flo. 029/09/48/01', 800, 4],

  ['gemeinde-dummerstorf', 'Gemeinde Dummerstorf', 'Dummerstorf', 'FF Kavelstorf', 'ELW 1', '2012', 'Flo. 029/02/11/01', 0, 0],
  ['gemeinde-dummerstorf', 'Gemeinde Dummerstorf', 'Dummerstorf', 'FF Kavelstorf', 'FwA Rüstsatz Bahn', '2004', '', 0, 0],
  ['gemeinde-dummerstorf', 'Gemeinde Dummerstorf', 'Dummerstorf', 'FF Kavelstorf', 'LF 10/6', '2007', 'Flo. 029/02/42/01', 600, 4],
  ['gemeinde-dummerstorf', 'Gemeinde Dummerstorf', 'Dummerstorf', 'FF Kavelstorf', 'TLF 16/25', '2004', 'Flo. 029/02/23/01', 2400, 4],

  ['gemeinde-dummerstorf', 'Gemeinde Dummerstorf', 'Dummerstorf', 'FF Kessin', 'FwA Öl', '1998', '', 0, 0],
  ['gemeinde-dummerstorf', 'Gemeinde Dummerstorf', 'Dummerstorf', 'FF Kessin', 'FwA Rettungsboot', '2018', '', 0, 0],
  ['gemeinde-dummerstorf', 'Gemeinde Dummerstorf', 'Dummerstorf', 'FF Kessin', 'GW-Öl', '', 'Flo. 029/03/55/01', 0, 2],
  ['gemeinde-dummerstorf', 'Gemeinde Dummerstorf', 'Dummerstorf', 'FF Kessin', 'LF 20/16', '2006', 'Flo. 029/03/44/01', 2000, 6],
  ['gemeinde-dummerstorf', 'Gemeinde Dummerstorf', 'Dummerstorf', 'FF Kessin', 'MTW (MTF)', '2012', 'Flo. 029/03/19/01', 0, 0],
  ['gemeinde-dummerstorf', 'Gemeinde Dummerstorf', 'Dummerstorf', 'FF Kessin', 'MZB', '', 'Flo. 029/03/79/01', 0, 0],

  ['gemeinde-dummerstorf', 'Gemeinde Dummerstorf', 'Dummerstorf', 'FF Lieblingshof', 'FwA Schlauch', '2008', '', 0, 0],
  ['gemeinde-dummerstorf', 'Gemeinde Dummerstorf', 'Dummerstorf', 'FF Lieblingshof', 'TSF-W', '', 'Flo. 029/08/48/01', 600, 4],

  ['gemeinde-dummerstorf', 'Gemeinde Dummerstorf', 'Dummerstorf', 'FF Petschow', 'FwA Schlauch', '', '', 0, 0],
  ['gemeinde-dummerstorf', 'Gemeinde Dummerstorf', 'Dummerstorf', 'FF Petschow', 'TSF-W', '2010', 'Flo. 029/07/48/01', 800, 4],

  ['gemeinde-dummerstorf', 'Gemeinde Dummerstorf', 'Dummerstorf', 'FF Prisannewitz', 'FwA TS (TSA)', '', '', 0, 0],
  ['gemeinde-dummerstorf', 'Gemeinde Dummerstorf', 'Dummerstorf', 'FF Prisannewitz', 'TSF-W', '1999', 'Flo. 029/10/48/01', 750, 4],

  ['gemeinde-dummerstorf', 'Gemeinde Dummerstorf', 'Dummerstorf', 'FF Schlage/Pankelow', 'FwA (sonst.)', '2025', '', 0, 0],
  ['gemeinde-dummerstorf', 'Gemeinde Dummerstorf', 'Dummerstorf', 'FF Schlage/Pankelow', 'TSF-W', '', 'Flo. 029/06/48/01', 1000, 4],

  // =========================================================================
  // PAGE 10 — Gemeinde Sanitz
  // =========================================================================
  ['gemeinde-sanitz', 'Gemeinde Sanitz', 'Sanitz', 'FF Gr. Lüsewitz', 'STA', '1979', '', 0, 0],
  ['gemeinde-sanitz', 'Gemeinde Sanitz', 'Sanitz', 'FF Gr. Lüsewitz', 'TSF-W', '1999', 'Flo. 091/02/48/01', 750, 4],

  ['gemeinde-sanitz', 'Gemeinde Sanitz', 'Sanitz', 'FF Gubkow', 'STA', '', '', 0, 0],
  ['gemeinde-sanitz', 'Gemeinde Sanitz', 'Sanitz', 'FF Gubkow', 'TSF-W', '2023', 'Flo. 091/03/48/01', 1000, 4],

  ['gemeinde-sanitz', 'Gemeinde Sanitz', 'Sanitz', 'FF Reppelin', 'TSF-W', '1999', 'Flo. 091/04/48/01', 750, 4],

  ['gemeinde-sanitz', 'Gemeinde Sanitz', 'Sanitz', 'FF Sanitz', 'Anhänger (einachsig)', '2019', '', 0, 0],
  ['gemeinde-sanitz', 'Gemeinde Sanitz', 'Sanitz', 'FF Sanitz', 'ELW 1', '2015', 'Flo. 091/01/11/01', 0, 1],
  ['gemeinde-sanitz', 'Gemeinde Sanitz', 'Sanitz', 'FF Sanitz', 'GW-G 2', '2000', 'Flo. 091/01/54/01', 0, 4],
  ['gemeinde-sanitz', 'Gemeinde Sanitz', 'Sanitz', 'FF Sanitz', 'HLF 20', '2019', 'Flo. 091/01/43/01', 2000, 4],
  ['gemeinde-sanitz', 'Gemeinde Sanitz', 'Sanitz', 'FF Sanitz', 'MTW (MTF)', '2007', '', 0, 0],
  ['gemeinde-sanitz', 'Gemeinde Sanitz', 'Sanitz', 'FF Sanitz', 'MZF', '1999', 'Flo. 091/01/19/01', 0, 0],
  ['gemeinde-sanitz', 'Gemeinde Sanitz', 'Sanitz', 'FF Sanitz', 'sonstige KFZ', '', '', 0, 0],
  ['gemeinde-sanitz', 'Gemeinde Sanitz', 'Sanitz', 'FF Sanitz', 'sonstige KFZ', '', '', 0, 0, '2. sonstige KFZ'],
  ['gemeinde-sanitz', 'Gemeinde Sanitz', 'Sanitz', 'FF Sanitz', 'STA', '1993', '', 0, 0],
  ['gemeinde-sanitz', 'Gemeinde Sanitz', 'Sanitz', 'FF Sanitz', 'TLF 16/25', '1996', 'Flo. 091/01/23/02', 2400, 4],
  ['gemeinde-sanitz', 'Gemeinde Sanitz', 'Sanitz', 'FF Sanitz', 'TLF 3000', '', 'Flo. 091/01/23/01', 3500, 2],

  ['gemeinde-sanitz', 'Gemeinde Sanitz', 'Sanitz', 'FF Vietow', 'FwA Schlauch', '', '', 0, 0],
  ['gemeinde-sanitz', 'Gemeinde Sanitz', 'Sanitz', 'FF Vietow', 'FwA Technische Hilfeleistung', '', '', 0, 0],
  ['gemeinde-sanitz', 'Gemeinde Sanitz', 'Sanitz', 'FF Vietow', 'TSF-W', '', 'Flo. 091/05/48/01', 1000, 4],

  // =========================================================================
  // PAGE 10–11 — Gemeinde Satow
  // =========================================================================
  ['gemeinde-satow', 'Gemeinde Satow', 'Satow', 'FF Gr. Bölkow/Hohen Luckow', 'MTW (MTF)', '1999', 'Flo. 093/02/19/01', 0, 0],
  ['gemeinde-satow', 'Gemeinde Satow', 'Satow', 'FF Gr. Bölkow/Hohen Luckow', 'TSF-W', '2005', 'Flo. 093/02/48/01', 600, 4],

  ['gemeinde-satow', 'Gemeinde Satow', 'Satow', 'FF Hanstorf', 'LF 10', '2022', 'Flo. 093/03/42/01', 1200, 4],
  ['gemeinde-satow', 'Gemeinde Satow', 'Satow', 'FF Hanstorf', 'MTW (MTF)', '2004', 'Flo. 093/03/19/01', 0, 0],

  ['gemeinde-satow', 'Gemeinde Satow', 'Satow', 'FF Heiligenhagen', 'TSF-W', '2002', 'Flo. 093/04/48/01', 500, 4],

  ['gemeinde-satow', 'Gemeinde Satow', 'Satow', 'FF Radegast', 'FwA Schlauch', '', '', 0, 0],
  ['gemeinde-satow', 'Gemeinde Satow', 'Satow', 'FF Radegast', 'LF 8/6', '1999', 'Flo. 093/05/42/01', 600, 4],

  ['gemeinde-satow', 'Gemeinde Satow', 'Satow', 'FF Satow', 'ELW 1', '2005', 'Flo. 093/01/11/01', 0, 0],
  ['gemeinde-satow', 'Gemeinde Satow', 'Satow', 'FF Satow', 'GW-Logistik', '2025', 'Flo. 093/01/59/01', 0, 0],
  ['gemeinde-satow', 'Gemeinde Satow', 'Satow', 'FF Satow', 'HLF 20', '', '', 0, 0],
  ['gemeinde-satow', 'Gemeinde Satow', 'Satow', 'FF Satow', 'LF 16/12', '2000', 'Flo. 093/01/44/01', 1900, 4],
  ['gemeinde-satow', 'Gemeinde Satow', 'Satow', 'FF Satow', 'TLF 16/25', '2003', 'Flo. 093/01/23/01', 2600, 4],

  // =========================================================================
  // PAGE 11 — Stadt Bad Doberan
  // =========================================================================
  ['stadt-bad-doberan', 'Stadt Bad Doberan', 'Bad Doberan', 'FF Bad Doberan', 'Anhänger (zweiachsig)', '2013', '', 0, 0],
  ['stadt-bad-doberan', 'Stadt Bad Doberan', 'Bad Doberan', 'FF Bad Doberan', 'DLK 23-12', '2022', 'Flo. 006/01/33/01', 0, 2],
  ['stadt-bad-doberan', 'Stadt Bad Doberan', 'Bad Doberan', 'FF Bad Doberan', 'ELW 1', '2019', 'Flo. 006/01/11/01', 0, 1],
  ['stadt-bad-doberan', 'Stadt Bad Doberan', 'Bad Doberan', 'FF Bad Doberan', 'FwA Öl', '', '', 0, 0],
  ['stadt-bad-doberan', 'Stadt Bad Doberan', 'Bad Doberan', 'FF Bad Doberan', 'FwA Ölskimmer', '', '', 0, 0],
  ['stadt-bad-doberan', 'Stadt Bad Doberan', 'Bad Doberan', 'FF Bad Doberan', 'GW-Dekon P', '', 'Flo. 006/01/94/01', 2000, 0],
  ['stadt-bad-doberan', 'Stadt Bad Doberan', 'Bad Doberan', 'FF Bad Doberan', 'GW-G 2', '', '', 0, 0],
  ['stadt-bad-doberan', 'Stadt Bad Doberan', 'Bad Doberan', 'FF Bad Doberan', 'GW-G 2', '', 'Flo. 006/01/54/01', 0, 4],
  ['stadt-bad-doberan', 'Stadt Bad Doberan', 'Bad Doberan', 'FF Bad Doberan', 'LF 20/16', '2006', 'Flo. 006/01/44/01', 2000, 4],
  ['stadt-bad-doberan', 'Stadt Bad Doberan', 'Bad Doberan', 'FF Bad Doberan', 'MZB', '2014', 'Flo. 006/01/79/01', 0, 0],
  ['stadt-bad-doberan', 'Stadt Bad Doberan', 'Bad Doberan', 'FF Bad Doberan', 'MZF', '2026', 'Flo. 006/01/19/01', 0, 0],
  ['stadt-bad-doberan', 'Stadt Bad Doberan', 'Bad Doberan', 'FF Bad Doberan', 'RW 2 - Kran', '', 'Flo. 006/01/52/01', 0, 0],
  ['stadt-bad-doberan', 'Stadt Bad Doberan', 'Bad Doberan', 'FF Bad Doberan', 'STA', '2021', '', 0, 0],
  ['stadt-bad-doberan', 'Stadt Bad Doberan', 'Bad Doberan', 'FF Bad Doberan', 'TLF 4000', '2017', 'Flo. 006/01/24/01', 4000, 4],

  // =========================================================================
  // PAGE 11 — Barlachstadt Güstrow
  // =========================================================================
  ['stadt-guestrow', 'Barlachstadt Güstrow', 'Güstrow', 'FF Barlachstadt Güstrow', 'DLK 23-12', '2021', 'Flo. 043/01/33/01', 0, 2],
  ['stadt-guestrow', 'Barlachstadt Güstrow', 'Güstrow', 'FF Barlachstadt Güstrow', 'ELW 1', '2026', 'Flo. 043/01/11/01', 0, 0],
  ['stadt-guestrow', 'Barlachstadt Güstrow', 'Güstrow', 'FF Barlachstadt Güstrow', 'ELW 2', '1997', 'Flo. 043/01/12/01', 0, 0],
  ['stadt-guestrow', 'Barlachstadt Güstrow', 'Güstrow', 'FF Barlachstadt Güstrow', 'FKH (Feldkochherd)', '', '', 0, 0],
  ['stadt-guestrow', 'Barlachstadt Güstrow', 'Güstrow', 'FF Barlachstadt Güstrow', 'FwA (sonst.)', '1998', '', 0, 0],
  ['stadt-guestrow', 'Barlachstadt Güstrow', 'Güstrow', 'FF Barlachstadt Güstrow', 'FwA NEA', '2023', '', 0, 0],
  ['stadt-guestrow', 'Barlachstadt Güstrow', 'Güstrow', 'FF Barlachstadt Güstrow', 'FwA NEA', '2023', '', 0, 0, '2. FwA NEA'],
  ['stadt-guestrow', 'Barlachstadt Güstrow', 'Güstrow', 'FF Barlachstadt Güstrow', 'FwA Pulver', '1994', '', 0, 0],
  ['stadt-guestrow', 'Barlachstadt Güstrow', 'Güstrow', 'FF Barlachstadt Güstrow', 'FwA Rettungsboot', '1997', '', 0, 0],
  ['stadt-guestrow', 'Barlachstadt Güstrow', 'Güstrow', 'FF Barlachstadt Güstrow', 'FwA Rüstsatz Bahn', '2007', '', 0, 0],
  ['stadt-guestrow', 'Barlachstadt Güstrow', 'Güstrow', 'FF Barlachstadt Güstrow', 'FwA Stromerzeuger 50KVA', '1988', '', 0, 0],
  ['stadt-guestrow', 'Barlachstadt Güstrow', 'Güstrow', 'FF Barlachstadt Güstrow', 'FwA Stromerzeuger 50KVA', '2010', '', 0, 0],
  ['stadt-guestrow', 'Barlachstadt Güstrow', 'Güstrow', 'FF Barlachstadt Güstrow', 'GW-KatS', '2003', 'Flo. 043/01/59/02', 0, 0],
  ['stadt-guestrow', 'Barlachstadt Güstrow', 'Güstrow', 'FF Barlachstadt Güstrow', 'GW-Logistik', '2009', 'Flo. 043/01/59/01', 0, 0],
  ['stadt-guestrow', 'Barlachstadt Güstrow', 'Güstrow', 'FF Barlachstadt Güstrow', 'HLF 20', '2014', 'Flo. 043/01/43/01', 2400, 5],
  ['stadt-guestrow', 'Barlachstadt Güstrow', 'Güstrow', 'FF Barlachstadt Güstrow', 'HLF 20', '2026', 'Flo. 043/02/43/01', 2600, 4],
  ['stadt-guestrow', 'Barlachstadt Güstrow', 'Güstrow', 'FF Barlachstadt Güstrow', 'KdoW', '2008', 'Flo. 043/01/10/01', 0, 0],
  ['stadt-guestrow', 'Barlachstadt Güstrow', 'Güstrow', 'FF Barlachstadt Güstrow', 'Krad', '1987', 'Flo. 043/01/76/01', 0, 0],
  ['stadt-guestrow', 'Barlachstadt Güstrow', 'Güstrow', 'FF Barlachstadt Güstrow', 'LF 20', '2023', 'Flo. 043/01/44/01', 0, 0],
  ['stadt-guestrow', 'Barlachstadt Güstrow', 'Güstrow', 'FF Barlachstadt Güstrow', 'MTW (MTF)', '2015', 'Flo. 043/01/19/01', 0, 0],
  ['stadt-guestrow', 'Barlachstadt Güstrow', 'Güstrow', 'FF Barlachstadt Güstrow', 'MTW (MTF)', '2019', 'Flo. 043/02/19/01', 0, 0],
  ['stadt-guestrow', 'Barlachstadt Güstrow', 'Güstrow', 'FF Barlachstadt Güstrow', 'MZB', '1997', 'Flo. 043/01/79/01', 0, 0],
  ['stadt-guestrow', 'Barlachstadt Güstrow', 'Güstrow', 'FF Barlachstadt Güstrow', 'SW 2000 (Tr.)', '1995', 'Flo. 043/02/63/01', 0, 0],
  ['stadt-guestrow', 'Barlachstadt Güstrow', 'Güstrow', 'FF Barlachstadt Güstrow', 'TLF 3000', '2024', 'Flo. 043/02/23/01', 3500, 2],

  // =========================================================================
  // PAGE 11 — Ostseeheilbad Graal-Müritz
  // =========================================================================
  ['gemeinde-graal-mueritz', 'Ostseeheilbad Graal-Müritz', 'Graal-Müritz', 'FF Graal-Müritz', 'DLK 23-12', '1995', 'Flo. 036/01/33/01', 0, 2],
  ['gemeinde-graal-mueritz', 'Ostseeheilbad Graal-Müritz', 'Graal-Müritz', 'FF Graal-Müritz', 'FKH (Feldkochherd)', '', '', 0, 0],
  ['gemeinde-graal-mueritz', 'Ostseeheilbad Graal-Müritz', 'Graal-Müritz', 'FF Graal-Müritz', 'FwA Öl', '', '', 0, 0],
  ['gemeinde-graal-mueritz', 'Ostseeheilbad Graal-Müritz', 'Graal-Müritz', 'FF Graal-Müritz', 'FwA Schlauch', '2016', '', 0, 0],
  ['gemeinde-graal-mueritz', 'Ostseeheilbad Graal-Müritz', 'Graal-Müritz', 'FF Graal-Müritz', 'HLF 20/16', '2011', 'Flo. 036/01/43/01', 1600, 4],
  ['gemeinde-graal-mueritz', 'Ostseeheilbad Graal-Müritz', 'Graal-Müritz', 'FF Graal-Müritz', 'MTW (MTF)', '2023', 'Flo. 036/01/19/01', 0, 0],
  ['gemeinde-graal-mueritz', 'Ostseeheilbad Graal-Müritz', 'Graal-Müritz', 'FF Graal-Müritz', 'MZB', '', 'Flo. 036/01/79/01', 0, 0],
  ['gemeinde-graal-mueritz', 'Ostseeheilbad Graal-Müritz', 'Graal-Müritz', 'FF Graal-Müritz', 'TLF 4000', '2016', 'Flo. 036/01/24/01', 4000, 4],

  // =========================================================================
  // PAGE 11–12 — Stadt Kröpelin
  // =========================================================================
  ['stadt-kroepelin', 'Stadt Kröpelin', 'Kröpelin', 'FF Kröpelin', 'DLK 18-12', '2008', 'Flo. 058/01/32/01', 0, 0],
  ['stadt-kroepelin', 'Stadt Kröpelin', 'Kröpelin', 'FF Kröpelin', 'ELW 1', '2007', 'Flo. 058/01/11/01', 0, 0],
  ['stadt-kroepelin', 'Stadt Kröpelin', 'Kröpelin', 'FF Kröpelin', 'FwA Logistik', '2012', '', 0, 0],
  ['stadt-kroepelin', 'Stadt Kröpelin', 'Kröpelin', 'FF Kröpelin', 'FwA Schlauch', '2023', '', 0, 0],
  ['stadt-kroepelin', 'Stadt Kröpelin', 'Kröpelin', 'FF Kröpelin', 'HLF 20/16', '2005', 'Flo. 058/01/43/01', 1600, 4],
  ['stadt-kroepelin', 'Stadt Kröpelin', 'Kröpelin', 'FF Kröpelin', 'MTW (MTF)', '', 'Flo. 058/03/19/01', 0, 0],
  ['stadt-kroepelin', 'Stadt Kröpelin', 'Kröpelin', 'FF Kröpelin', 'MTW (MTF)', '', 'Flo. 058/04/19/01', 0, 0],
  ['stadt-kroepelin', 'Stadt Kröpelin', 'Kröpelin', 'FF Kröpelin', 'TLF 16/25', '1998', 'Flo. 058/01/23/01', 2400, 4],
  ['stadt-kroepelin', 'Stadt Kröpelin', 'Kröpelin', 'FF Kröpelin', 'TSF-W', '', 'Flo. 058/02/48/01', 1000, 4],
  ['stadt-kroepelin', 'Stadt Kröpelin', 'Kröpelin', 'FF Kröpelin', 'TSF-W', '', 'Flo. 058/03/48/01', 1000, 4],
  ['stadt-kroepelin', 'Stadt Kröpelin', 'Kröpelin', 'FF Kröpelin', 'TSF-W', '2022', 'Flo. 058/04/48/01', 1000, 4],

  // =========================================================================
  // PAGE 12 — Ostseebad Kühlungsborn
  // =========================================================================
  ['stadt-kuehlungsborn', 'Ostseebad Kühlungsborn', 'Kühlungsborn', 'FF Kühlungsborn', 'Amphibienfahrzeug', '2016', '', 0, 0],
  ['stadt-kuehlungsborn', 'Ostseebad Kühlungsborn', 'Kühlungsborn', 'FF Kühlungsborn', 'Anhänger (einachsig)', '', '', 0, 0],
  ['stadt-kuehlungsborn', 'Ostseebad Kühlungsborn', 'Kühlungsborn', 'FF Kühlungsborn', 'Anhänger (zweiachsig)', '', '', 0, 0],
  ['stadt-kuehlungsborn', 'Ostseebad Kühlungsborn', 'Kühlungsborn', 'FF Kühlungsborn', 'DLK 23-12', '2023', 'Flo. 060/01/33/01', 0, 2],
  ['stadt-kuehlungsborn', 'Ostseebad Kühlungsborn', 'Kühlungsborn', 'FF Kühlungsborn', 'ELW 1', '2020', 'Flo. 060/01/11/01', 0, 0],
  ['stadt-kuehlungsborn', 'Ostseebad Kühlungsborn', 'Kühlungsborn', 'FF Kühlungsborn', 'FwA Öl', '', '', 0, 0],
  ['stadt-kuehlungsborn', 'Ostseebad Kühlungsborn', 'Kühlungsborn', 'FF Kühlungsborn', 'HLF 20/16', '2006', 'Flo. 060/01/43/01', 1600, 5],
  ['stadt-kuehlungsborn', 'Ostseebad Kühlungsborn', 'Kühlungsborn', 'FF Kühlungsborn', 'MTW (MTF)', '2003', 'Flo. 060/01/19/02', 0, 0],
  ['stadt-kuehlungsborn', 'Ostseebad Kühlungsborn', 'Kühlungsborn', 'FF Kühlungsborn', 'MTW (MTF)', '2010', 'Flo. 060/01/19/01', 0, 0],
  ['stadt-kuehlungsborn', 'Ostseebad Kühlungsborn', 'Kühlungsborn', 'FF Kühlungsborn', 'MZB', '2005', 'Flo. 060/01/79/01', 0, 0],
  ['stadt-kuehlungsborn', 'Ostseebad Kühlungsborn', 'Kühlungsborn', 'FF Kühlungsborn', 'MZB', '2014', '', 0, 0],
  ['stadt-kuehlungsborn', 'Ostseebad Kühlungsborn', 'Kühlungsborn', 'FF Kühlungsborn', 'sonstige KFZ', '', '', 0, 0],
  ['stadt-kuehlungsborn', 'Ostseebad Kühlungsborn', 'Kühlungsborn', 'FF Kühlungsborn', 'TLF 4000', '2024', 'Flo. 060/01/24/01', 4000, 4],

  // =========================================================================
  // PAGE 12 — Stadt Neubukow
  // =========================================================================
  ['stadt-neubukow', 'Stadt Neubukow', 'Neubukow', 'FF Neubukow', 'Anhänger (einachsig)', '', '', 0, 0],
  ['stadt-neubukow', 'Stadt Neubukow', 'Neubukow', 'FF Neubukow', 'Anhänger (zweiachsig)', '2016', '', 0, 0],
  ['stadt-neubukow', 'Stadt Neubukow', 'Neubukow', 'FF Neubukow', 'ELW 1', '2013', 'Flo. 074/01/11/01', 0, 0, 'Auch FüGr Amt Neubukow-Salzhaff'],
  ['stadt-neubukow', 'Stadt Neubukow', 'Neubukow', 'FF Neubukow', 'HLF 20/16', '', 'Flo. 074/01/43/01', 2000, 4],
  ['stadt-neubukow', 'Stadt Neubukow', 'Neubukow', 'FF Neubukow', 'LF 16-TS', '', 'Flo. 074/01/45/02', 0, 4],
  ['stadt-neubukow', 'Stadt Neubukow', 'Neubukow', 'FF Neubukow', 'LF 20', '2024', 'Flo. 074/01/44/01', 2600, 4],
  ['stadt-neubukow', 'Stadt Neubukow', 'Neubukow', 'FF Neubukow', 'LF KatS', '2025', 'Flo. 074/01/45/01', 1000, 4],
  ['stadt-neubukow', 'Stadt Neubukow', 'Neubukow', 'FF Neubukow', 'MTW (MTF)', '', 'Flo. 074/01/19/01', 0, 0],
  ['stadt-neubukow', 'Stadt Neubukow', 'Neubukow', 'FF Neubukow', 'STA', '', '', 0, 0],

  // =========================================================================
  // PAGE 12 — Stadt Teterow
  // =========================================================================
  ['stadt-teterow', 'Stadt Teterow', 'Teterow', 'FF Teterow', 'Anhänger (zweiachsig)', '2004', '', 0, 0],
  ['stadt-teterow', 'Stadt Teterow', 'Teterow', 'FF Teterow', 'ELW 1', '2008', 'Flo. 106/01/11/01', 0, 0],
  ['stadt-teterow', 'Stadt Teterow', 'Teterow', 'FF Teterow', 'GW-Logistik', '1999', 'Flo. 106/01/59/01', 0, 0],
  ['stadt-teterow', 'Stadt Teterow', 'Teterow', 'FF Teterow', 'LF 16/12', '2000', 'Flo. 106/01/44/01', 1240, 6],
  ['stadt-teterow', 'Stadt Teterow', 'Teterow', 'FF Teterow', 'LF 20', '2022', 'Flo. 106/01/44/02', 2405, 4],
  ['stadt-teterow', 'Stadt Teterow', 'Teterow', 'FF Teterow', 'MTW (MTF)', '2021', 'Flo. 106/01/19/01', 0, 0],
  ['stadt-teterow', 'Stadt Teterow', 'Teterow', 'FF Teterow', 'RTB 2', '', 'Flo. 106/01/79/01', 0, 0],
  ['stadt-teterow', 'Stadt Teterow', 'Teterow', 'FF Teterow', 'Schlauchboot', '', '', 0, 0],
  ['stadt-teterow', 'Stadt Teterow', 'Teterow', 'FF Teterow', 'Schlauchboot', '', '', 0, 0, '2. Schlauchboot'],
  ['stadt-teterow', 'Stadt Teterow', 'Teterow', 'FF Teterow', 'TMB F32 TLK', '2018', 'Flo. 106/01/36/01', 0, 2],

  // =========================================================================
  // NICHT-FEUERWEHR BOS & KATASTROPHENSCHUTZ LANDKREIS ROSTOCK (FMS LRO)
  // Rettungsdienst / SEG / MTF / DLRG / THW / Polizei
  // =========================================================================
  // DLRG & Wasserrettung Landkreis Rostock
  ['bos-dlrg-lro', 'DLRG / Wasserrettung LRO', 'Bad Doberan', 'DLRG Bad Doberan', 'ELW RD', '2021', '001-1-11-1 (Pelikan LRO)', 0, 0, 'FMS LRO · Einsatzleitwagen Wasserrettung/RD'],
  ['bos-dlrg-lro', 'DLRG / Wasserrettung LRO', 'Bad Doberan', 'DLRG Bad Doberan', 'GW-W', '2020', '001-1-58-1 (Pelikan LRO)', 0, 0, 'FMS LRO · Gerätewagen Wasserrettung + Einsatztaucher'],
  ['bos-dlrg-lro', 'DLRG / Wasserrettung LRO', 'Bad Doberan', 'DLRG Bad Doberan', 'MZB / Rettungsboot', '2019', '001-1-78-1 (Pelikan LRO)', 0, 0, 'FMS LRO · Mehrzweckboot Ostsee/Warnow'],
  ['bos-dlrg-lro', 'DLRG / Wasserrettung LRO', 'Kühlungsborn', 'DLRG Kühlungsborn', 'GW-W', '2018', '001-2-58-1 (Pelikan LRO)', 0, 0, 'Küsten- & Wasserrettungsgruppe West'],
  ['bos-dlrg-lro', 'DLRG / Wasserrettung LRO', 'Güstrow', 'DRK Wasserwacht Güstrow', 'GW-W + Boot', '2020', '002-1-58-1 (Rotkreuz LRO)', 0, 0, 'Binnengewässer- & Eisrettung LRO'],

  // Rettungsdienst, LNA, OrgL & SEG / MTF Landkreis Rostock
  ['bos-rd-lro', 'Rettungsdienst & SEG LRO', 'Altkalen', 'RW Altkalen', 'NEF', '2022', '004-1-82-1 (Rettung LRO)', 0, 0, 'FMS LRO · Notarzteinsatzfahrzeug'],
  ['bos-rd-lro', 'Rettungsdienst & SEG LRO', 'Bad Doberan', 'RD Landkreis Rostock', 'LNA-PKW', '2021', '006-1-08-1 (Rettung LRO)', 0, 0, 'FMS LRO · Leitender Notarzt (LNA)'],
  ['bos-rd-lro', 'Rettungsdienst & SEG LRO', 'Bad Doberan', 'RD Landkreis Rostock', 'ORGL-PKW', '2021', '006-1-09-1 (Rettung LRO)', 0, 0, 'FMS LRO · Organisatorischer Leiter RD (OrgL)'],
  ['bos-rd-lro', 'Rettungsdienst & SEG LRO', 'Bad Doberan', 'SEG Rettung ASB Bad Doberan', 'MTW-SEG', '2020', '006-1-11-1 (Sama LRO)', 0, 0, 'FMS LRO · Führung/MTW SEG Rettung ASB'],
  ['bos-rd-lro', 'Rettungsdienst & SEG LRO', 'Bad Doberan', 'SEG Rettung ASB Bad Doberan', 'GW-San', '2021', '006-1-59-1 (Sama LRO)', 0, 0, 'Gerätewagen Sanität (BHP / MANV-Ausstattung)'],
  ['bos-rd-lro', 'Rettungsdienst & SEG LRO', 'Bad Doberan', 'SEG Rettung ASB Bad Doberan', 'KTW-B (4-Tragen)', '2020', '006-1-85-1 (Sama LRO)', 0, 0, 'KatS-Krankentransportwagen Bund (MANV)'],
  ['bos-rd-lro', 'Rettungsdienst & SEG LRO', 'Bad Doberan', 'RW Bad Doberan', 'RTW', '2023', '006-1-83-1 (Rettung LRO)', 0, 0, 'Regelrettungsdienst Bad Doberan / Warnow-West'],
  ['bos-rd-lro', 'Rettungsdienst & SEG LRO', 'Bad Doberan', 'RW Bad Doberan', 'NEF', '2023', '006-1-82-1 (Rettung LRO)', 0, 0, 'Notarztstandort Bad Doberan'],
  ['bos-rd-lro', 'Rettungsdienst & SEG LRO', 'Kritzmow / Sievershagen', 'RW Kritzmow', 'RTW', '2023', '008-1-83-1 (Rettung LRO)', 0, 0, 'Rettungswache Amt Warnow-West / B103 / A20'],
  ['bos-rd-lro', 'Rettungsdienst & SEG LRO', 'Güstrow', 'DRK SEG Sanität Güstrow', 'GW-San', '2021', '012-1-59-1 (Rotkreuz LRO)', 0, 0, 'SEG Sanität & Behandlungsplatz 25'],
  ['bos-rd-lro', 'Rettungsdienst & SEG LRO', 'Güstrow', 'DRK SEG Betreuung Güstrow', 'GW-Bt / Feldkochherd', '2019', '012-1-68-1 (Rotkreuz LRO)', 0, 0, 'Betreuungszug / Verpflegung Einsatzkräfte & Betroffene'],
  ['bos-rd-lro', 'Rettungsdienst & SEG LRO', 'Rostock / LRO', 'MTF 11 (Medical Task Force)', 'FüKW MTF', '2022', 'MTF-11 / 11-01', 0, 0, 'Medical Task Force Führungskraftwagen (Bund)'],
  ['bos-rd-lro', 'Rettungsdienst & SEG LRO', 'Rostock / LRO', 'MTF 11 (Medical Task Force)', 'GW-Dekon-V (MTF)', '2022', 'MTF-11 / 93-01', 0, 0, 'Dekontamination Verletzter (MTF Bund)'],
  ['bos-rd-lro', 'Rettungsdienst & SEG LRO', 'Güstrow', 'DRF Luftrettung', 'RTH Christoph 34', '2022', 'Christoph 34', 0, 0, 'Rettungshubschrauber Güstrow (Primär- & Intensivtransport)'],

  // THW Ortsverbände Landkreis Rostock & Region
  ['bos-thw-lro', 'THW Landkreis Rostock', 'Kägsdorf / Bad Doberan', 'THW OV Kägsdorf', 'ELW 1 (MTW TZ)', '2021', '006-1-2110 (Heros Bad Doberan)', 0, 0, 'FMS LRO · Zugtrupp Technischer Zug'],
  ['bos-thw-lro', 'THW Landkreis Rostock', 'Kägsdorf / Bad Doberan', 'THW OV Kägsdorf', 'GKW 1', '2020', '006-1-2251 (Heros Bad Doberan)', 0, 0, 'FMS LRO · Gerätekraftwagen Bergungsgruppe'],
  ['bos-thw-lro', 'THW Landkreis Rostock', 'Kägsdorf / Bad Doberan', 'THW OV Kägsdorf', 'GKW 2 (MzGW)', '2019', '006-1-2453 (Heros Bad Doberan)', 0, 0, 'FMS LRO · Mehrzweckgerätewagen Fachgruppe N'],
  ['bos-thw-lro', 'THW Landkreis Rostock', 'Güstrow', 'THW OV Güstrow', 'GKW 1', '2021', '012-1-2251 (Heros Güstrow)', 0, 0, 'Bergungsgruppe / Abstützsystem Holz'],
  ['bos-thw-lro', 'THW Landkreis Rostock', 'Güstrow', 'THW OV Güstrow', 'Radlader / FGr Räumen', '2018', '012-1-4361 (Heros Güstrow)', 0, 0, 'Fachgruppe Räumen (Großbrände / Trümmer)'],
  ['bos-thw-lro', 'THW Landkreis Rostock', 'Rostock / LRO', 'THW Fachberater LRO', 'KdoW / Fachberater', '2022', 'Heros LRO 10/10', 0, 0, 'THW-Fachberater für ELW 1/2 & Führungsstab'],

  // Polizei & Autobahnpolizei Landkreis Rostock
  ['bos-pol-lro', 'Polizei Landkreis Rostock', 'Bad Doberan', 'Polizeirevier Bad Doberan', 'FuStW', '2023', 'Küstenvogel DBR 10/1', 0, 0, 'Funkstreifenwagen Zuständigkeitsbereich Warnow-West'],
  ['bos-pol-lro', 'Polizei Landkreis Rostock', 'Dummerstorf', 'Autobahnpolizei Dummerstorf', 'FuStW BAB A20/A19', '2023', 'Küstenvogel BAB 20/1', 0, 0, 'Vollsperrung & Unfallaufnahme BAB A20 / B103'],
  ['bos-pol-lro', 'Polizei Landkreis Rostock', 'Warnemünde / Rostock', 'Wasserschutzpolizei', 'WSP-Boot', '2021', 'WSP Warnow 1', 0, 0, 'Unterstützung Warnow- & Küstenlagen'],
];

function inferBrigadeId(tenantId: string, fireDepartment: string): BrigadeId {
  if (tenantId !== 'amt-warnow-west') return 'amt';
  const fd = fireDepartment.toLowerCase();
  if (fd.includes('kritzmow') || fd.includes('schwaß') || fd.includes('schwass')) return 'kritzmow';
  if (fd.includes('elmenhorst')) return 'elmenhorst';
  if (fd.includes('lambrechtshagen')) return 'lambrechtshagen';
  if (fd.includes('papendorf')) return 'papendorf';
  if (fd.includes('pölchow') || fd.includes('poelchow')) return 'poelchow';
  if (fd.includes('stäbelow') || fd.includes('staebelow')) return 'staebelow';
  if (fd.includes('ziesendorf')) return 'ziesendorf';
  return 'amt';
}

function inferCrewSize(vehicleType: string): string {
  const t = vehicleType.toUpperCase();
  if (t.includes('ANHÄNGER') || t.includes('FWA') || t === 'STA' || t.includes('FKH') || t.includes('TRAILER')) {
    return 'Anhänger';
  }
  if (t.includes('BOOT') || t.includes('MZB') || t.includes('RTB')) return 'Boot';
  if (t.includes('QUAD') || t.includes('KRAD')) return '1/0';
  if (t.includes('RTH') || t.includes('HUBSCHRAUBER')) return '1/2';
  if (t.includes('RTW') || t.includes('NEF') || t.includes('KTW')) return '1/1';
  if (t.includes('LNA') || t.includes('ORGL') || t.includes('FUSTW') || t.includes('KDOW') || t.includes('FIRST RESPONDER')) return '1/1';
  if (t.includes('GKW') || t.includes('MZGW')) return '1/8';
  if (t.includes('GW-SAN') || t.includes('GW-BT')) return '1/5';
  if (t.includes('DLK') || t.includes('TMB') || t.includes('RW') || t.includes('GTLF')) return '1/2';
  if (t.includes('ELW') || t.includes('FÜKW')) return '1/3';
  if (t.includes('TLF 4000') || t.includes('TLF 3000') || t.includes('TLF-W')) return '1/2';
  if (t.includes('TLF')) return '1/5';
  if (t.includes('TSF') || t.includes('MLF') || t.includes('KLF')) return '1/5';
  if (t.includes('HLF') || t.includes('LF ')) return '1/8';
  if (t.includes('GW') || t.includes('SW ') || t.includes('CBRN')) return '1/2';
  if (t.includes('MTW') || t.includes('MZF')) return '1/7';
  return '1/2';
}

function slugPart(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 28);
}

export const ROSTOCK_VEHICLES_CATALOG: Vehicle[] = RAW_ROSTOCK_VEHICLES.map((row, idx) => {
  const [
    tenantId,
    amtName,
    municipality,
    fireDepartment,
    vehicleType,
    buildYear,
    callSign,
    waterLiters,
    paCount,
    extraNotes,
  ] = row;

  const id = `lro_${String(idx + 1).padStart(3, '0')}_${slugPart(fireDepartment)}_${slugPart(vehicleType)}`.slice(
    0,
    96
  );

  const equipmentParts: string[] = [];
  if (paCount > 0) equipmentParts.push(`${paCount} Stück PA-Geräte`);
  if (waterLiters > 0) equipmentParts.push(`${waterLiters.toLocaleString('de-DE')} L Löschwasser`);

  return {
    id,
    callSign,
    vehicleType,
    licensePlate: '',
    brigadeId: inferBrigadeId(tenantId, fireDepartment),
    scope: 'amt',
    fmsStatus: '2',
    crewSize: inferCrewSize(vehicleType),
    waterLiters,
    foamLiters: 0,
    equipment: equipmentParts.join(' · '),
    notes: extraNotes || '',
    tenantId,
    amtName,
    municipality,
    fireDepartment,
    buildYear,
    paCount,
    isCatalog: true,
    createdBy: 'catalog_lro',
  };
});

export interface RostockAmtGroup {
  tenantId: string;
  amtName: string;
  vehicleCount: number;
  departmentCount: number;
}

export const ROSTOCK_AMT_GROUPS: RostockAmtGroup[] = (() => {
  const map = new Map<string, { amtName: string; count: number; depts: Set<string> }>();
  for (const v of ROSTOCK_VEHICLES_CATALOG) {
    const key = v.tenantId || 'amt-warnow-west';
    const entry = map.get(key) || {
      amtName: v.amtName || 'Landkreis Rostock',
      count: 0,
      depts: new Set<string>(),
    };
    entry.count += 1;
    if (v.fireDepartment) entry.depts.add(v.fireDepartment);
    map.set(key, entry);
  }
  return Array.from(map.entries())
    .map(([tenantId, val]) => ({
      tenantId,
      amtName: val.amtName,
      vehicleCount: val.count,
      departmentCount: val.depts.size,
    }))
    .sort((a, b) => {
      if (a.tenantId === 'amt-warnow-west') return -1;
      if (b.tenantId === 'amt-warnow-west') return 1;
      return a.amtName.localeCompare(b.amtName, 'de');
    });
})();
