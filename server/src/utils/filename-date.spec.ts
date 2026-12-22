import { describe, expect, it } from 'vitest';
import { getFilenameDate, isMonthFirst } from 'src/utils/filename-date.js';

const now = new Date('2026-12-22T12:00:00.000Z');

describe(getFilenameDate.name, () => {
  it.each([
    ['IMG_20240611_184203.jpg', '2024-06-11T18:42:03.000Z'],
    ['20240611184203.jpg', '2024-06-11T18:42:03.000Z'],
    ['VID_20240611_184203123.mp4', '2024-06-11T18:42:03.000Z'],
    ['MVIMG_20190215_193501.MP4', '2019-02-15T19:35:01.000Z'],
    ['IMG_20190221_112112042_BURST000_COVER_TOP.MP4', '2019-02-21T11:21:12.000Z'],
    ['00055IMG_00055_BURST20190216172030_COVER.jpg', '2019-02-16T17:20:30.000Z'],
    ['201801261147521000.jpg', '2018-01-26T11:47:52.000Z'],
    ['20231207_101605_001.jpg', '2023-12-07T10:16:05.000Z'],
    ['DJI_20240822123456_0001_D.JPG', '2024-08-22T12:34:56.000Z'],
    ['Bebop2_20180719194940+0200.mp4', '2018-07-19T19:49:40.000Z'],
    ['AR_EFFECT_20141126193511.mp4', '2014-11-26T19:35:11.000Z'],
    ['20221109T2030.jpg', '2022-11-09T20:30:00.000Z'],
    ['20230927 19.13.15.jpg', '2023-09-27T19:13:15.000Z'],
    ['Screenshot_20240611-184203_Maps.jpg', '2024-06-11T18:42:03.000Z'],
    ['Screenshot 2024-06-11 at 18.42.03.png', '2024-06-11T18:42:03.000Z'],
    ['Screenshot 2024-06-11 at 6.42.03 PM.png', '2024-06-11T18:42:03.000Z'],
    ['Screenshot 2024-06-11 at 12.42.03 AM.png', '2024-06-11T00:42:03.000Z'],
    ['Screenshot 2024-06-11 at 6.42 PM.png', '2024-06-11T18:42:00.000Z'],
    ['Screenshot 2019_05_21 at 10.45.52.png', '2019-05-21T10:45:52.000Z'],
    ['Screenshot_2019-04-16-11-19-37-232_com.google.a.jpg', '2019-04-16T11:19:37.000Z'],
    ['Screenshot_2023-9-7_191315.jpg', '2023-09-07T19:13:15.000Z'],
    ['Screenshot_2023.09.27T191315.jpg', '2023-09-27T19:13:15.000Z'],
    ['Screenshot from 2022-12-17 19-45-43.png', '2022-12-17T19:45:43.000Z'],
    ['WhatsApp Image 2024-06-11 at 18.42.03 (1).jpeg', '2024-06-11T18:42:03.000Z'],
    ['signal-2024-06-11-18-42-03.jpg', '2024-06-11T18:42:03.000Z'],
    ['signal-2023-09-17-184120_002.jpeg', '2023-09-17T18:41:20.000Z'],
    ['telegram_2020-01-30_09-18.jpg', '2020-01-30T09:18:00.000Z'],
    ['2004-02-18-08.30.00.jpg', '2004-02-18T08:30:00.000Z'],
    ['2016_01_30_11_49_15.mp4', '2016-01-30T11:49:15.000Z'],
    ['22-04-06 15-21-03 2160.jpg', '2022-04-06T15:21:03.000Z'],
    ['Foto 11.06.2024 18.42.03.jpg', '2024-06-11T18:42:03.000Z'],
    ['Screenshot - 12242013 - 06_56_20 PM.png', '2013-12-24T18:56:20.000Z'],
    ['20230101 edit of 20240611_184203.jpg', '2024-06-11T18:42:03.000Z'],
    ['20240611_184203_9c801dd4-6f9c-4e7b-a2d1-08c136e43c01.jpg', '2024-06-11T18:42:03.000Z'],
  ])('should read the date and time of %s', (name, expected) => {
    expect(getFilenameDate(name, now)).toMatchObject({ values: [new Date(expected)], hasTime: true, isUtc: false });
  });

  it.each([
    ['IMG-20240611-WA0007.jpg', '2024-06-11T12:00:00.000Z'],
    ['20240611_75_1_69dd.jpeg', '2024-06-11T12:00:00.000Z'],
    ['20240611_1842.jpg', '2024-06-11T12:00:00.000Z'],
    ['scan_2024-06-11.jpg', '2024-06-11T12:00:00.000Z'],
    ['2024-6-11.jpg', '2024-06-11T12:00:00.000Z'],
    ['2024-06-11_25-57-18.jpg', '2024-06-11T12:00:00.000Z'],
    ['Screenshot 2024-06-11 at 10545.52.png', '2024-06-11T12:00:00.000Z'],
    ['11.06.2024.jpg', '2024-06-11T12:00:00.000Z'],
    ['1.6.2024.jpg', '2024-06-01T12:00:00.000Z'],
    ['06.13.2024.jpg', '2024-06-13T12:00:00.000Z'],
    ['06-13-2024.jpg', '2024-06-13T12:00:00.000Z'],
    ['13-06-2024.jpg', '2024-06-13T12:00:00.000Z'],
    ['06-06-2024.jpg', '2024-06-06T12:00:00.000Z'],
    ['12252012(001).jpg', '2012-12-25T12:00:00.000Z'],
    ['IMG_20240611_994203.jpg', '2024-06-11T12:00:00.000Z'],
  ])('should use noon for %s', (name, expected) => {
    expect(getFilenameDate(name, now)).toMatchObject({ values: [new Date(expected)], hasTime: false, isUtc: false });
  });

  it.each([
    ['PXL_20240611_224203123.jpg', '2024-06-11T22:42:03.000Z'],
    ['PXL_20240611_224203123.MP.jpg', '2024-06-11T22:42:03.000Z'],
    ['FB_IMG_1718145723000.jpg', '2024-06-11T22:42:03.000Z'],
    ['mmexport1718145723000.jpg', '2024-06-11T22:42:03.000Z'],
    ['Screenshot_2024-06-11T22:42:03Z.jpg', '2024-06-11T22:42:03.000Z'],
    ['20240611T224203Z.jpg', '2024-06-11T22:42:03.000Z'],
  ])('should treat %s as UTC', (name, expected) => {
    expect(getFilenameDate(name, now)).toMatchObject({ values: [new Date(expected)], hasTime: true, isUtc: true });
  });

  it.each([['06-11-2024.jpg'], ['6-11-2024.jpg'], ['06_11_2024.jpg'], ['06112024.jpg']])(
    'should return the day first and the month first reading of %s',
    (name) => {
      expect(getFilenameDate(name, now)?.values).toEqual([
        new Date('2024-11-06T12:00:00.000Z'),
        new Date('2024-06-11T12:00:00.000Z'),
      ]);
    },
  );

  it('should drop a reading in the future', () => {
    expect(getFilenameDate('06-11-2024.jpg', new Date('2024-07-01T00:00:00.000Z'))?.values).toEqual([
      new Date('2024-06-11T12:00:00.000Z'),
    ]);
  });

  it.each([
    ['DSC_4100.jpg'],
    ['IMG_20241399_120000.jpg'],
    ['20250230_101500.jpg'],
    ['a3f49b2c-2024-4611-8b1e-20240611aaaa.jpg'],
    ['d41d8cd98f00b20420240611998ecf84.jpg'],
    ['order-120240611.jpg'],
    ['202406111842.jpg'],
    ['IMG_29991231_235959.jpg'],
    ['4000x3000_edit.jpg'],
    ['991231-125200.jpg'],
    ['22-04-06 15-21-03.jpg'],
    ['received_1212200152146.jpg'],
    ['2024-21-05.jpg'],
    ['2016-0101.jpg'],
    ['Berlin_2019_3_12.jpg'],
    ['Berlin_3_12_2019.jpg'],
    ['99992024.jpg'],
    [''],
  ])('should find no date in %s', (name) => {
    expect(getFilenameDate(name, now)).toBeUndefined();
  });

  it.each([
    ['IMG_20240611_184203.jpg', '20240611_184203'],
    ['IMG_20240611_994203.jpg', '20240611'],
    ['IMG-20240611-WA0007.jpg', '20240611'],
    ['PXL_20240611_224203123.jpg', '20240611_224203123'],
    ['FB_IMG_1718145723000.jpg', '1718145723000'],
    ['Foto 11.06.2024 18.42.03.jpg', '11.06.2024 18.42.03'],
    ['22-04-06 15-21-03 2160.jpg', '22-04-06 15-21-03'],
    ['9c801dd4-6f9c-4e7b-a2d1-08c136e43c01_2024-06-11.jpg', '2024-06-11'],
  ])('should locate the date in %s', (name, expected) => {
    const { start, end } = getFilenameDate(name, now)!;
    expect(name.slice(start, end)).toBe(expected);
  });
});

describe(isMonthFirst.name, () => {
  it.each([
    ['en-US', true],
    ['en-GB', false],
    ['de-DE', false],
    ['ja-JP', false],
    ['sv-SE', false],
  ])('should return the order for %s', (locale, expected) => {
    expect(isMonthFirst(locale)).toBe(expected);
  });
});
