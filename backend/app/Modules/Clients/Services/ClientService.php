<?php

declare(strict_types=1);

namespace App\Modules\Clients\Services;

use App\Models\Client;
use App\Models\Consent;
use App\Models\User;
use App\Modules\Clients\Enums\ClinicalHistoryStatus;
use App\Modules\Clients\Enums\ConsentKind;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Pagination\LengthAwarePaginator;

final class ClientService
{
    /** Without the answers nor the signature, which weigh much more. */
    private const string HISTORY_STATUS = 'clinicalHistory:id,client_id,status';

    /**
     * @param  array<string, mixed>  $personalData
     */
    public function register(array $personalData): Client
    {
        return $this->withSummary(Client::query()->create($personalData));
    }

    /**
     * @param  array<string, mixed>  $personalData
     */
    public function correct(Client $client, array $personalData): Client
    {
        $client->update($personalData);

        return $this->withSummary($client);
    }

    /**
     * Loads how many times she has been attended and when was the latest, and how far her records went.
     */
    public function withSummary(Client $client): Client
    {
        return $client->loadCount('visits')->loadMax('visits', 'date')
            ->load(self::HISTORY_STATUS)
            ->loadExists(['consents as photos_consent_signed' => self::photosConsent(...)]);
    }

    /**
     * @return LengthAwarePaginator<int, Client>
     */
    public function list(User $viewer, int $pageNumber, int $pageSize, string $search = '', bool $onlyIncompleteHistories = false): LengthAwarePaginator
    {
        $isPhone = $search !== '' && preg_match('/^[\d\s\-().+]+$/', $search) === 1;
        $digits = preg_replace('/\D/', '', $search) ?? '';

        return Client::query()->visibleTo($viewer)->with(['specialist', self::HISTORY_STATUS])
            ->withCount('visits')->withMax('visits', 'date')
            ->withExists(['consents as photos_consent_signed' => self::photosConsent(...)])
            ->when($onlyIncompleteHistories, fn (Builder $query) => $query->whereDoesntHave(
                'clinicalHistory', fn (Builder $history) => $history->where('status', ClinicalHistoryStatus::Complete)
            ))
            ->when($isPhone, fn (Builder $query) => $query->whereRaw("phone like ? escape '\\'", [self::escapeLike($digits).'%']))
            ->when($search !== '' && ! $isPhone, fn (Builder $query) => $query->whereRaw(
                "search_name like ? escape '\\'", ['%'.self::escapeLike(Client::searchable($search)).'%']
            ))
            ->orderBy('search_name')->orderBy('id')
            ->paginate(perPage: $pageSize, pageName: 'page[number]', page: $pageNumber)
            ->appends(array_filter(['page' => ['size' => $pageSize], 'filter' => array_filter([
                'search' => $search,
                'clinical_history' => $onlyIncompleteHistories ? 'incomplete' : '',
            ], fn (string $value): bool => $value !== '')]));
    }

    /**
     * @param  Builder<Consent>  $consents
     */
    private static function photosConsent(Builder $consents): void
    {
        $consents->where('kind', ConsentKind::Photos);
    }

    /**
     * Makes % and _ plain characters in a LIKE pattern (backslash is the escape on SQLite and Postgres).
     */
    private static function escapeLike(string $value): string
    {
        return addcslashes($value, '\\%_');
    }
}
