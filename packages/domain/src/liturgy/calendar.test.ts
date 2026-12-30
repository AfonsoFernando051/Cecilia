import { describe, expect, it } from 'vitest';
import { computeLiturgicalDay, computeLiturgicalMonth, isWithinComputedCalendar } from './calendar';
import { easterSunday } from './easter';

const day = (date: string) => computeLiturgicalDay(date);

describe('easterSunday', () => {
  it.each([
    [2000, '2000-04-23'],
    [2008, '2008-03-23'],
    [2024, '2024-03-31'],
    [2026, '2026-04-05'],
    [2027, '2027-03-28'],
    // O mais tarde que a Páscoa pode cair.
    [2038, '2038-04-25'],
  ])('is computed for %i', (year, date) => {
    expect(easterSunday(year)).toBe(date);
  });
});

describe('seasons and Sundays (Normas Universais, nn. 18-44)', () => {
  it.each([
    ['2026-11-28', 'ordinary', 'green', 'Sábado da 34ª Semana do Tempo Comum'],
    ['2026-11-29', 'advent', 'purple', '1º Domingo do Advento'],
    ['2026-12-13', 'advent', 'rose', '3º Domingo do Advento'],
    ['2026-12-18', 'advent', 'purple', 'Sexta-feira da 3ª Semana do Advento'],
    ['2026-12-30', 'christmas', 'white', '30 de dezembro, na Oitava do Natal'],
    ['2027-01-03', 'christmas', 'white', '2º Domingo depois do Natal'],
    ['2027-01-05', 'christmas', 'white', 'Terça-feira do Tempo do Natal'],
    ['2027-01-11', 'ordinary', 'green', 'Segunda-feira da 1ª Semana do Tempo Comum'],
    ['2027-02-07', 'ordinary', 'green', '5º Domingo do Tempo Comum'],
    ['2027-02-10', 'lent', 'purple', 'Quarta-feira de Cinzas'],
    ['2027-02-11', 'lent', 'purple', 'Quinta-feira depois das Cinzas'],
    ['2027-02-14', 'lent', 'purple', '1º Domingo da Quaresma'],
    ['2027-03-07', 'lent', 'rose', '4º Domingo da Quaresma'],
    ['2027-03-21', 'lent', 'red', 'Domingo de Ramos da Paixão do Senhor'],
    ['2027-03-22', 'lent', 'purple', 'Segunda-feira Santa'],
    ['2027-03-25', 'triduum', 'white', 'Quinta-feira Santa, Ceia do Senhor'],
    ['2027-03-26', 'triduum', 'red', 'Sexta-feira da Paixão do Senhor'],
    ['2027-03-27', 'triduum', 'white', 'Sábado Santo, Vigília Pascal'],
    // O domingo encerra o Tríduo e já é Tempo Pascal (n. 22), o que importa para as músicas.
    ['2027-03-28', 'easter', 'white', 'Domingo da Páscoa na Ressurreição do Senhor'],
    ['2027-03-29', 'easter', 'white', 'Segunda-feira da Oitava da Páscoa'],
    ['2027-04-04', 'easter', 'white', '2º Domingo da Páscoa'],
    ['2027-05-16', 'easter', 'red', 'Domingo de Pentecostes'],
    // Depois de Pentecostes a contagem volta de trás para a frente, até a 34ª semana.
    ['2026-05-25', 'ordinary', 'green', 'Segunda-feira da 8ª Semana do Tempo Comum'],
    ['2027-05-17', 'ordinary', 'green', 'Segunda-feira da 7ª Semana do Tempo Comum'],
  ])('on %s: %s, %s, %s', (date, season, color, celebration) => {
    expect(day(date)).toMatchObject({ date, season, color, celebration });
  });
});

describe('solemnities and feasts of the General Roman Calendar', () => {
  it.each([
    ['2026-12-08', 'white', 'Imaculada Conceição da Bem-aventurada Virgem Maria'],
    ['2026-12-25', 'white', 'Natal do Senhor'],
    ['2026-12-26', 'red', 'Santo Estêvão, primeiro mártir'],
    ['2026-12-27', 'white', 'Sagrada Família de Jesus, Maria e José'],
    // Sem domingo na oitava (Natal num domingo), a Sagrada Família vai para o dia 30.
    ['2022-12-30', 'white', 'Sagrada Família de Jesus, Maria e José'],
    ['2027-01-01', 'white', 'Santa Maria, Mãe de Deus'],
    ['2027-01-06', 'white', 'Epifania do Senhor'],
    ['2027-01-10', 'white', 'Batismo do Senhor'],
    ['2027-05-06', 'white', 'Ascensão do Senhor'],
    ['2027-05-23', 'white', 'Santíssima Trindade'],
    ['2027-05-27', 'white', 'Santíssimo Corpo e Sangue de Cristo'],
    ['2027-06-04', 'white', 'Sagrado Coração de Jesus'],
    ['2027-06-29', 'red', 'São Pedro e São Paulo, Apóstolos'],
    ['2027-09-14', 'red', 'Exaltação da Santa Cruz'],
    ['2027-11-02', 'purple', 'Comemoração de Todos os Fiéis Defuntos'],
    ['2026-11-22', 'white', 'Nosso Senhor Jesus Cristo, Rei do Universo'],
    // Uma festa do Senhor toma o lugar do domingo do Tempo Comum.
    ['2025-02-02', 'white', 'Apresentação do Senhor'],
    // A festa de um santo, não.
    ['2022-07-03', 'green', '14º Domingo do Tempo Comum'],
    // Festa na Quaresma passa à frente do dia de semana.
    ['2027-02-22', 'white', 'Cátedra de São Pedro, Apóstolo'],
    // Festa impedida pela Oitava da Páscoa é omitida no ano.
    ['2025-04-25', 'white', 'Sexta-feira da Oitava da Páscoa'],
  ])('on %s keeps %s: %s', (date, color, celebration) => {
    expect(day(date)).toMatchObject({ color, celebration });
  });
});

describe('transfer of impeded solemnities (Normas Universais, nn. 5, 56 e 60)', () => {
  it.each([
    // Domingo do Advento: segunda-feira seguinte.
    ['2024-12-08', '2º Domingo do Advento', '2024-12-09', 'Imaculada Conceição'],
    // Domingo da Quaresma: segunda-feira seguinte.
    ['2023-03-19', '4º Domingo da Quaresma', '2023-03-20', 'São José'],
    // Semana Santa: o dia livre mais próximo, antes de Ramos.
    ['2008-03-19', 'Quarta-feira Santa', '2008-03-15', 'São José'],
    // Anunciação na Semana Santa: segunda depois do 2º domingo da Páscoa.
    ['2024-03-25', 'Segunda-feira Santa', '2024-04-08', 'Anunciação'],
    ['2008-03-25', 'Terça-feira da Oitava', '2008-03-31', 'Anunciação'],
    // Duas solenidades no mesmo dia: a do Senhor fica.
    ['2022-06-24', 'Sagrado Coração', '2022-06-23', 'Natividade de São João Batista'],
    ['1978-03-19', 'Domingo de Ramos', '1978-03-18', 'São José'],
    ['1973-06-29', 'Sagrado Coração', '1973-06-28', 'São Pedro e São Paulo'],
    ['2038-06-24', 'Corpo e Sangue', '2038-06-23', 'Natividade de São João Batista'],
  ])('on %s there is %s, and %s has %s', (impeded, stays, moved, solemnity) => {
    expect(day(impeded).celebration).toContain(stays);
    expect(day(moved).celebration).toContain(solemnity);
  });
});

describe('Gloria (IGMR 53; BR08)', () => {
  it.each([
    ['2026-12-06', false, 'domingo do Advento'],
    ['2026-12-08', true, 'solenidade no Advento'],
    ['2026-12-31', true, 'oitava do Natal'],
    ['2027-01-05', false, 'dia de semana do Natal'],
    ['2027-02-10', false, 'Cinzas'],
    ['2027-02-14', false, 'domingo da Quaresma'],
    ['2027-02-22', true, 'festa na Quaresma'],
    ['2027-03-25', true, 'Ceia do Senhor'],
    ['2027-03-26', false, 'Sexta-feira Santa'],
    ['2027-03-27', true, 'Vigília Pascal'],
    ['2027-04-07', false, 'dia de semana da Páscoa'],
    ['2027-06-06', true, 'domingo do Tempo Comum'],
    ['2027-06-07', false, 'dia de semana do Tempo Comum'],
    ['2027-11-02', false, 'Fiéis Defuntos'],
  ])('on %s is %s (%s)', (date, gloria) => {
    expect(day(date).gloria).toBe(gloria);
  });
});

describe('what the computed calendar says about itself', () => {
  it('is identified as computed, general and not reviewed', () => {
    expect(day('2027-06-06')).toMatchObject({
      region: 'geral',
      source: { isMock: false, reviewed: false, name: 'Calendário Romano Geral, calculado' },
    });
  });

  it.each([
    ['2027-01-06', 'Epifania'],
    ['2027-01-03', 'Epifania'],
    ['2027-05-06', 'Ascensão'],
    ['2027-05-09', 'Ascensão'],
    ['2027-05-27', 'Corpus Christi'],
    ['2027-05-30', 'Corpus Christi'],
  ])('warns on %s that %s may be moved to a Sunday (n. 7)', (date, name) => {
    expect(day(date).notice).toContain(name);
    expect(day(date).notice).toContain('dia santo de guarda');
  });

  it.each(['2023-01-09', '2024-01-08', '2029-01-08'])(
    'warns on %s that a moved Epiphany puts the Baptism on this Monday',
    (date) => {
      expect(day(date).notice).toContain('Batismo do Senhor');
      expect(day(date).notice).toContain('segunda-feira');
    },
  );

  it('has no transfer warning when 6 January is already a Sunday', () => {
    expect(day('2030-01-06').notice).toBeUndefined();
  });

  it('has no warning on an ordinary day', () => {
    expect(day('2027-06-07').notice).toBeUndefined();
  });

  it('gives every day of a month, in order', () => {
    const february = computeLiturgicalMonth(2028, 2);

    expect(february).toHaveLength(29);
    expect(february[0]?.date).toBe('2028-02-01');
    expect(february[28]?.date).toBe('2028-02-29');
  });

  it('gives every day of many years one celebration, without losing a solemnity', () => {
    const solemnities = [
      'Santa Maria, Mãe de Deus',
      'São José',
      'Anunciação',
      'Natividade de São João Batista',
      'São Pedro e São Paulo',
      'Assunção',
      'Todos os Santos',
      'Imaculada',
    ];
    for (let year = 2025; year <= 2060; year += 1) {
      const names = Array.from({ length: 12 }, (_, month) =>
        computeLiturgicalMonth(year, month + 1),
      )
        .flat()
        .map((each) => each.celebration);
      for (const solemnity of solemnities) {
        expect(
          names.filter((name) => name.includes(solemnity)),
          `${solemnity} em ${year}`,
        ).toHaveLength(1);
      }
    }
    // Varre treze mil dias: sob cobertura e em paralelo, passa do limite padrão de 5 s.
  }, 30_000);
});

describe('Mass on the evening before (Normas Universais, nn. 3 e 61)', () => {
  it.each([
    ['2026-12-24', 'Natal do Senhor', 'christmas', 'white', true, 'christmas', null],
    ['2023-12-24', 'Natal do Senhor', 'christmas', 'white', true, 'christmas', null],
    [
      '2026-12-31',
      'Santa Maria, Mãe de Deus',
      'christmas',
      'white',
      true,
      'mary-mother-of-god',
      null,
    ],
    ['2027-06-05', '10º Domingo do Tempo Comum', 'ordinary', 'green', true, 'ordinary-10', 'B'],
    ['2026-12-12', '3º Domingo do Advento', 'advent', 'rose', false, 'advent-3', 'B'],
    ['2027-05-05', 'Ascensão do Senhor', 'easter', 'white', true, 'ascension', 'B'],
  ])('on %s already belongs to %s', (date, celebration, season, color, gloria, id, cycle) => {
    expect(day(date).evening).toEqual({
      celebration,
      season,
      color,
      gloria,
      liturgy: { celebration: id, cycle },
    });
    expect(day(date).notice).toContain(`À noite, a Missa já é de: ${celebration}.`);
  });

  it.each([
    ['2027-06-08', 'dia de semana'],
    ['2027-03-24', 'a Quinta-feira Santa não começa na véspera'],
    ['2027-11-01', 'os Fiéis Defuntos não começam na véspera'],
    // Assunção num sábado, à frente do domingo do Tempo Comum que vem depois.
    ['2026-08-15', 'solenidade à frente do domingo seguinte'],
    // Mesma posição na Tabela: a noite continua sendo do próprio dia (n. 61).
    ['2028-06-23', 'Sagrado Coração à frente de São João Batista'],
    ['2030-06-28', 'Sagrado Coração à frente de São Pedro e São Paulo'],
    ['2031-11-01', 'Todos os Santos à frente dos Fiéis Defuntos em domingo'],
  ])('on %s stays with the day itself (%s)', (date) => {
    expect(day(date).evening).toBeUndefined();
  });

  it.each(['2027-01-05', '2027-05-05', '2027-05-26'])(
    'says on %s that the warning does not hold where the solemnity moves to Sunday',
    (date) => {
      expect(day(date).notice).toContain('não vale onde a celebração passa para domingo');
    },
  );

  it('says nothing about transfers on the eve of a solemnity that does not move', () => {
    expect(day('2027-06-28').notice).toBe(
      'À noite, a Missa já é de: São Pedro e São Paulo, Apóstolos.',
    );
  });

  it('keeps the Sunday when a lower celebration follows it', () => {
    // 07/12/2025 é domingo do Advento, à frente da Imaculada do dia seguinte.
    expect(day('2025-12-07').evening).toBeUndefined();
  });
});

describe('years the calendar is computed for', () => {
  it.each([
    ['1969-12-31', false],
    ['1970-01-01', true],
    ['2100-12-31', true],
    ['2101-01-01', false],
    ['0002-05-01', false],
  ])('%s: %s', (date, within) => {
    expect(isWithinComputedCalendar(date)).toBe(within);
  });
});
