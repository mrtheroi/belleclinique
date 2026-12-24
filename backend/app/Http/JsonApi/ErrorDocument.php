<?php

declare(strict_types=1);

namespace App\Http\JsonApi;

use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Throwable;

/**
 * Renders any exception of the API as a JSON:API error document.
 */
final class ErrorDocument
{
    public const string MEDIA_TYPE = 'application/vnd.api+json';

    public static function render(Throwable $exception, Request $request): JsonResponse
    {
        if ($exception instanceof ValidationException) {
            return self::respond(self::validationErrors($exception, $request), $exception->status);
        }

        [$status, $detail, $headers] = match (true) {
            $exception instanceof AuthenticationException => [Response::HTTP_UNAUTHORIZED, $exception->getMessage(), []],
            $exception instanceof AuthorizationException => [Response::HTTP_FORBIDDEN, $exception->getMessage(), []],
            $exception instanceof ModelNotFoundException,
            $exception->getPrevious() instanceof ModelNotFoundException => [Response::HTTP_NOT_FOUND, 'Not Found', []],
            $exception instanceof HttpExceptionInterface => [$exception->getStatusCode(), $exception->getMessage(), $exception->getHeaders()],
            default => [Response::HTTP_INTERNAL_SERVER_ERROR, 'Server Error', []],
        };

        $detail = $detail === '' ? Response::$statusTexts[$status] ?? 'Error' : $detail;

        return self::respond([self::error($status, $detail)], $status, $headers);
    }

    /**
     * @param  list<array<string, mixed>>  $errors
     * @param  array<array-key, mixed>  $headers
     */
    private static function respond(array $errors, int $status, array $headers = []): JsonResponse
    {
        return new JsonResponse(['errors' => $errors], $status, [...$headers, 'Content-Type' => self::MEDIA_TYPE]);
    }

    /**
     * "page.size" becomes "page[size]", as it is written in the query string.
     */
    private static function queryParameter(string $field): string
    {
        $segments = explode('.', $field);
        $name = array_shift($segments);

        return $name.implode('', array_map(fn (string $segment): string => '['.$segment.']', $segments));
    }

    private static function pointer(string $field): string
    {
        $path = str_replace('.', '/', $field);

        return str_starts_with($field, 'data.') ? '/'.$path : '/data/attributes/'.$path;
    }

    /**
     * One error per message; route parameters are named as such, everything else is a body attribute.
     *
     * @return list<array<string, mixed>>
     */
    private static function validationErrors(ValidationException $exception, Request $request): array
    {
        $parameters = array_keys($request->route()?->parameters() ?? []);
        $errors = [];

        foreach ($exception->validator->errors()->messages() as $field => $messages) {
            $source = match (true) {
                in_array($field, $parameters, true) => ['parameter' => $field],
                $request->query->has(explode('.', $field)[0]) => ['parameter' => self::queryParameter($field)],
                default => ['pointer' => self::pointer($field)],
            };

            foreach ($messages as $message) {
                $errors[] = [...self::error($exception->status, $message), 'source' => $source];
            }
        }

        return $errors;
    }

    /**
     * @return array{status: string, title: string, detail: string}
     */
    private static function error(int $status, string $detail): array
    {
        return [
            'status' => (string) $status,
            'title' => Response::$statusTexts[$status] ?? 'Error',
            'detail' => $detail,
        ];
    }
}
