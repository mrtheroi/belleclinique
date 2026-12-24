<?php

declare(strict_types=1);

namespace App\Modules\Clients\Services;

use App\Models\Client;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Pagination\LengthAwarePaginator;

final class ClientService
{
    /**
     * @param  array<string, string>  $personalData
     */
    public function register(array $personalData): Client
    {
        return Client::query()->create($personalData);
    }

    /**
     * @return LengthAwarePaginator<int, Client>
     */
    public function list(int $pageNumber, int $pageSize, string $search = ''): LengthAwarePaginator
    {
        $digits = preg_replace('/\D/', '', $search) ?? '';

        return Client::query()
            ->when($search !== '', fn (Builder $query) => $query->where(function (Builder $query) use ($search, $digits): void {
                $query->where('search_name', 'like', '%'.Client::searchable($search).'%');
                if ($digits !== '') {
                    $query->orWhere('phone', 'like', $digits.'%');
                }
            }))
            ->orderBy('search_name')->orderBy('id')
            ->paginate(perPage: $pageSize, pageName: 'page[number]', page: $pageNumber)
            ->appends(array_filter(['page' => ['size' => $pageSize], 'filter' => $search === '' ? null : ['search' => $search]]));
    }
}
