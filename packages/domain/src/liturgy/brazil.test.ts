import { describe, expect, it } from 'vitest';
import { computeLiturgicalDay, computeLiturgicalMonth } from './calendar';

const day = (date: string) => computeLiturgicalDay(date, 'BR');

describe('solemnities moved to Sunday in Brazil', () => {
  it.each([
    ['2025-01-05', 'epiphany'],
    ['2025-06-01', 'ascension'],
    ['2025-06-29', 'peter-and-paul'],
    ['2025-08-17', 'assumption'],
    ['2027-01-03', 'epiphany'],
    ['2027-01-10', 'baptism-of-the-lord'],
    ['2027-01-17', 'ordinary-2'],
    ['2027-05-09', 'ascension'],
    ['2027-05-27', 'corpus-christi'],
    ['2027-07-04', 'peter-and-paul'],
    ['2027-08-15', 'assumption'],
    ['2027-11-07', 'all-saints'],
    ['2028-01-09', 'baptism-of-the-lord'],
    ['2028-07-02', 'peter-and-paul'],
    ['2028-08-20', 'assumption'],
    ['2028-11-05', 'all-saints'],
    ['2029-01-07', 'epiphany'],
    ['2029-01-14', 'ordinary-2'],
    ['2029-05-13', 'ascension'],
    ['2029-07-01', 'peter-and-paul'],
    ['2029-08-19', 'assumption'],
    ['2029-11-04', 'all-saints'],
    ['2030-01-06', 'epiphany'],
  ])('on %s is %s', (date, celebration) => {
    expect(day(date).liturgy?.celebration).toBe(celebration);
  });

  it.each(['2027-01-06', '2027-05-06', '2027-06-29', '2028-08-15', '2027-11-01'])(
    'leaves %s as a weekday',
    (date) => {
      expect(day(date).liturgy).toBeUndefined();
    },
  );

  it('celebrates the Baptism on Monday when the Epiphany falls on 7 or 8 January', () => {
    expect(day('2029-01-08').liturgy?.celebration).toBe('baptism-of-the-lord');
    expect(day('2029-01-09').celebration).toBe('Terça-feira da 1ª Semana do Tempo Comum');
  });

  it('keeps All Saints on 1 November when All Souls is on Sunday', () => {
    expect(day('2025-11-01').liturgy?.celebration).toBe('all-saints');
    expect(day('2025-11-02').liturgy?.celebration).toBe('all-souls');
  });

  it('celebrates every moved solemnity once a year, whatever the year', () => {
    const moved = ['epiphany', 'ascension', 'peter-and-paul', 'assumption', 'all-saints'];
    for (let year = 2025; year <= 2060; year += 1) {
      const found = Array.from({ length: 12 }, (_, month) =>
        computeLiturgicalMonth(year, month + 1, 'BR'),
      )
        .flat()
        .map((each) => each.liturgy?.celebration);
      for (const id of [...moved, 'our-lady-aparecida']) {
        expect(
          found.filter((each) => each === id),
          `${id} em ${year}`,
        ).toHaveLength(1);
      }
    }
  }, 30_000);
});

describe('what is proper to Brazil', () => {
  it('has Our Lady of Aparecida, also over a Sunday', () => {
    const aparecida = {
      celebration: 'Nossa Senhora da Conceição Aparecida, Padroeira do Brasil',
      color: 'white',
      gloria: true,
    };
    expect(day('2027-10-12')).toMatchObject(aparecida);
    expect(day('2025-10-12')).toMatchObject(aparecida);
  });

  it('identifies itself and does not warn of transfers it already made', () => {
    expect(day('2027-01-03')).toMatchObject({ region: 'BR', source: { reviewed: false } });
    expect(day('2027-01-03').notice).toBeUndefined();
    expect(day('2027-05-08').notice).toBe('À noite, a Missa já é de: Ascensão do Senhor.');
  });

  it('is not what the calendar answers without asking for it', () => {
    expect(computeLiturgicalDay('2027-01-03')).toMatchObject({
      region: 'geral',
      celebration: '2º Domingo depois do Natal',
    });
  });
});
