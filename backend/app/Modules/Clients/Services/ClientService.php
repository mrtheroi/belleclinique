<?php

declare(strict_types=1);

namespace App\Modules\Clients\Services;

use App\Models\Client;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Pagination\LengthAwarePaginator;

final class ClientService
{
    /**
     * @param  array<string, mixed>  $personalData
     */
    public function register(array $personalData): Client
    {
        return Client::query()->create($personalData);
    }

    /**
     * @param  array<string, mixed>  $personalData
     */
    public function correct(Client $client, array $personalData): Client
    {
        $client->update($personalData);

        return $client;
    }

    /**
     * @return LengthAwarePaginator<int, Client>
     */
    public function list(User $viewer, int $pageNumber, int $pageSize, string $search = ''): LengthAwarePaginator
    {
        $isPhone = $search !== '' && preg_match('/^[\d\s\-().+]+$/', $search) === 1;
        $digits = preg_replace('/\D/', '', $search) ?? '';

        return Client::query()->visibleTo($viewer)->with('specialist')
            ->when($isPhone, fn (Builder $query) => $query->whereRaw("phone like ? escape '\\'", [self::escapeLike($digits).'%']))
            ->when($search !== '' && ! $isPhone, fn (Builder $query) => $query->whereRaw(
                "search_name like ? escape '\\'", ['%'.self::escapeLike(Client::searchable($search)).'%']
            ))
            ->orderBy('search_name')->orderBy('id')
            ->paginate(perPage: $pageSize, pageName: 'page[number]', page: $pageNumber)
            ->appends(array_filter(['page' => ['size' => $pageSize], 'filter' => $search === '' ? null : ['search' => $search]]));
    }

    /**
     * Makes % and _ plain characters in a LIKE pattern (backslash is the escape on SQLite and Postgres).
     */
    private static function escapeLike(string $value): string
    {
        return addcslashes($value, '\\%_');
    }
}
