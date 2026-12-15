import { ValueConverter } from '@adaskothebeast/http-params-processor-core';
import { TestBed } from '@angular/core/testing';

import { HttpParamsProcessorService } from './http-params-processor.service';

class Money {
  constructor(public readonly amount: string) {}
}

const moneyConverter = new ValueConverter<Money, string>(
  {
    normalizeValue: (value) => value.amount,
    canHandle: (value): value is Money => value instanceof Money,
  },
  {
    serializeValue: (value) => value,
    canHandle: (value): value is string => typeof value === 'string',
  },
);

describe('HttpParamsProcessorService', () => {
  let service: HttpParamsProcessorService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(HttpParamsProcessorService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should process undefined', () => {
    const httpParams = service.process('p', undefined);
    const result = httpParams.toString();

    expect(result).toBe('');
  });

  it('should process null', () => {
    const httpParams = service.process('p', null);
    const result = httpParams.toString();

    expect(result).toBe('');
  });

  it('should process text with space', () => {
    const httpParams = service.process('p', 'text1 text2');
    const result = httpParams.toString();

    expect(result).toBe('p=text1%20text2');
  });

  it('should process simple array', () => {
    const httpParams = service.process('p', [1, 2]);
    const result = httpParams.toString();

    expect(result).toBe('p%5B0%5D=1&p%5B1%5D=2');
  });

  it('should process empty object', () => {
    const httpParams = service.process('p', {});
    const result = httpParams.toString();

    expect(result).toBe('');
  });

  it('should process simple object', () => {
    const httpParams = service.process('p', { a: 1 });
    const result = httpParams.toString();

    expect(result).toBe('p.a=1');
  });

  it('should process date', () => {
    const httpParams = service.process('p', {
      a: new Date(Date.UTC(2021, 5, 4, 10, 31, 0)),
    });
    const result = httpParams.toString();

    expect(result).toBe('p.a=2021-06-04T10:31:00.000Z');
  });

  it('should process undefined property', () => {
    const httpParams = service.process('p', {
      a: 'a',
      b: undefined,
    });
    const result = httpParams.toString();

    expect(result).toBe('p.a=a');
  });

  it('should process simple object with two properties', () => {
    const httpParams = service.process('p', { a: 1, b: 'text' });
    const result = httpParams.toString();

    expect(result).toBe('p.a=1&p.b=text');
  });

  it('should process object with array', () => {
    const httpParams = service.process('p', { a: [1, 2] });
    const result = httpParams.toString();

    expect(result).toBe('p.a%5B0%5D=1&p.a%5B1%5D=2');
  });

  it('should process object with internal object', () => {
    const httpParams = service.process('p', {
      a: {
        b: 1,
        c: 'text',
      },
    });
    const result = httpParams.toString();

    expect(result).toBe('p.a.b=1&p.a.c=text');
  });

  it('should process array of object', () => {
    const httpParams = service.process('p', [
      {
        a: 1,
        b: 'text',
      },
      {
        a: 2,
      },
    ]);
    const result = httpParams.toString();

    expect(result).toBe('p%5B0%5D.a=1&p%5B0%5D.b=text&p%5B1%5D.a=2');
  });

  it('should process complex object tree', () => {
    const httpParams = service.process('p', {
      arr: [
        {
          id: '1',
          innerArr: [
            {
              id: '1.1',
              text: 'first first',
            },
            {
              id: '1.2',
              text: 'first second',
            },
          ],
        },
        {
          id: '2',
          innerArr: [
            {
              id: '2.1',
              text: 'second first',
            },
            {
              id: '2.2',
              text: 'second second',
            },
          ],
        },
      ],
    });
    const result = httpParams.toString();

    expect(result).toBe(
      'p.arr%5B0%5D.id=1&p.arr%5B0%5D.innerArr%5B0%5D.id=1.1&p.arr%5B0%5D.innerArr%5B0%5D.text=first%20first&p.arr%5B0%5D.innerArr%5B1%5D.id=1.2&p.arr%5B0%5D.innerArr%5B1%5D.text=first%20second&p.arr%5B1%5D.id=2&p.arr%5B1%5D.innerArr%5B0%5D.id=2.1&p.arr%5B1%5D.innerArr%5B0%5D.text=second%20first&p.arr%5B1%5D.innerArr%5B1%5D.id=2.2&p.arr%5B1%5D.innerArr%5B1%5D.text=second%20second',
    );
  });

  it('should process simple object with type', () => {
    const httpParams = service.process('p', { $type: 'classA', a: 1 });
    const result = httpParams.toString();

    expect(result).toBe('p.a=1');
  });

  it('should process empty array', () => {
    const httpParams = service.process('p', []);
    const result = httpParams.toString();

    expect(result).toBe('');
  });

  it('should detect circular reference in object', () => {
    const obj: Record<string, unknown> = { a: 1 };
    obj['self'] = obj;

    expect(() => service.process('p', obj)).toThrow(
      'Circular reference detected at key: p.self',
    );
  });

  it('should detect circular reference in nested object', () => {
    const child: Record<string, unknown> = { name: 'child' };
    const parent: Record<string, unknown> = { name: 'parent', child: child };
    child['parent'] = parent;

    expect(() => service.process('p', parent)).toThrow(
      'Circular reference detected at key: p.child.parent',
    );
  });

  it('should detect circular reference in array', () => {
    const arr: unknown[] = [1, 2];
    arr.push(arr);

    expect(() => service.process('p', arr)).toThrow(
      'Circular reference detected at key: p[2]',
    );
  });

  it('should convert non-plain class instances before traversing them', () => {
    const httpParams = service.process(
      'p',
      { price: new Money('12.50') },
      { valueConverters: [moneyConverter] },
    );

    expect(httpParams.toString()).toBe('p.price=12.50');
  });

  it('should traverse class instances when no converter handles them', () => {
    const httpParams = service.process('p', { price: new Money('12.50') });

    expect(httpParams.toString()).toBe('p.price.amount=12.50');
  });

  it('should fall back to String for Date when no value converters are configured', () => {
    const date = new Date(Date.UTC(2021, 5, 4, 10, 31, 0));
    const httpParams = service.process(
      'p',
      { a: date },
      { valueConverters: [] },
    );

    expect(httpParams.get('p.a')).toBe(String(date));
  });

  it('should use keyFormatter.transformComplexObject when it returns HttpParams', () => {
    const httpParams = service.process(
      'p',
      { a: 1 },
      {
        keyFormatter: {
          formatObjectKey: (prefix, prop) => `${prefix}.${prop}`,
          formatArrayKey: (prefix, idx) => `${prefix}[${idx}]`,
          transformComplexObject: (params, key, obj) =>
            params.append(key, JSON.stringify(obj)),
        },
      },
    );

    expect(httpParams.get('p')).toBe('{"a":1}');
  });

  it('should continue traversal when keyFormatter.transformComplexObject returns null', () => {
    const httpParams = service.process(
      'p',
      { a: 1 },
      {
        keyFormatter: {
          formatObjectKey: (prefix, prop) => `${prefix}.${prop}`,
          formatArrayKey: (prefix, idx) => `${prefix}[${idx}]`,
          transformComplexObject: () => null,
        },
      },
    );

    expect(httpParams.toString()).toBe('p.a=1');
  });
});
