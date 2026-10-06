import { ArgumentsHost, HttpStatus } from '@nestjs/common';
import { SafeExceptionFilter } from './http-exception.filter';

describe('safe exception filter', () => {
  it('hides unexpected failures and duplicate-key details from the client', () => {
    const spy = jest
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const filter = new SafeExceptionFilter();
    const unexpected = capture(
      filter,
      new Error(
        'mongodb://user:pass@db.example/citi dup key: { email: "ada@example.com" }',
      ),
    );
    expect(unexpected).toEqual({
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      body: {
        statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
        message: 'Something went wrong.',
      },
    });

    const duplicate = capture(filter, {
      code: 11000,
      message: 'E11000 dup key: { email: "ada@example.com" }',
    });
    expect(duplicate.status).toBe(HttpStatus.CONFLICT);
    expect(JSON.stringify(duplicate.body)).not.toContain('ada@example.com');

    const logged = spy.mock.calls.flat().join(' ');
    expect(logged).not.toContain('user:pass');
    expect(logged).not.toContain('ada@example.com');
    spy.mockRestore();
  });

  it('asks the caller to retry a write conflict', () => {
    const filter = new SafeExceptionFilter();
    const body = capture(filter, { code: 112, message: 'WriteConflict' });
    expect(body).toEqual({
      status: HttpStatus.CONFLICT,
      body: {
        statusCode: HttpStatus.CONFLICT,
        message: 'This record was updated at the same time. Try again.',
      },
    });
  });
});

function capture(filter: SafeExceptionFilter, exception: unknown) {
  let status = 0;
  let body: unknown;
  const host = {
    switchToHttp: () => ({
      getResponse: () => ({
        status: (code: number) => {
          status = code;
          return {
            json: (payload: unknown) => {
              body = payload;
            },
          };
        },
      }),
    }),
  } as ArgumentsHost;
  filter.catch(exception, host);
  return { status, body };
}
