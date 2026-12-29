<?php

declare(strict_types=1);

namespace App\Models;

use App\Modules\Inventory\Enums\InventoryItemType;
use Database\Factories\InventoryItemFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;
use Normalizer;

/**
 * Something the clinic keeps in stock. How much there is comes from its lots.
 *
 * @property int $id
 * @property string $name
 * @property string $search_name
 * @property InventoryItemType $type
 * @property string $unit in plural, as «viales»
 * @property int $minimum with less than this it has to be bought again
 * @property int|null $price_cents what it is sold at; null when it is not sold
 * @property int $revision how many movements it has had
 * @property-read Collection<int, InventoryLot> $availableLots
 */
#[Fillable(['name', 'type', 'unit', 'minimum', 'price_cents'])]
class InventoryItem extends Model
{
    /** @use HasFactory<InventoryItemFactory> */
    use HasFactory;

    protected $attributes = ['revision' => 0];

    /**
     * Keeps a lowercase, accent-free copy of the name so two articles cannot share it.
     */
    protected static function booted(): void
    {
        static::saving(function (InventoryItem $item): void {
            $item->search_name = self::searchable($item->name);
        });
    }

    /**
     * Keeps symbols, unlike the names of people: «½ ml» and «¼ ml» are two articles.
     */
    public static function searchable(string $text): string
    {
        $decomposed = Normalizer::normalize($text, Normalizer::FORM_D);

        $folded = Str::lower((string) preg_replace('/\p{Mn}+/u', '', is_string($decomposed) ? $decomposed : $text));
        $composed = Normalizer::normalize($folded, Normalizer::FORM_C);

        return is_string($composed) ? $composed : $folded;
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return ['type' => InventoryItemType::class, 'minimum' => 'integer', 'price_cents' => 'integer', 'revision' => 'integer'];
    }

    /**
     * @return HasMany<InventoryLot, $this>
     */
    public function lots(): HasMany
    {
        return $this->hasMany(InventoryLot::class);
    }

    /**
     * The lots with something left, the first to expire first and what does not expire last.
     *
     * @return HasMany<InventoryLot, $this>
     */
    public function availableLots(): HasMany
    {
        return $this->lots()->where('quantity', '>', 0)->orderByRaw('expires_on is null')->orderBy('expires_on')->orderBy('id');
    }

    /**
     * What can be sold: the lots with something left that have not expired, in the order they go out.
     *
     * @return Collection<int, InventoryLot>
     */
    public function sellableLots(): Collection
    {
        $today = Client::clinicToday();

        return $this->availableLots->filter(fn (InventoryLot $lot): bool => $lot->quantity > 0 && ! $lot->expires_on?->lt($today));
    }

    public function sellableStock(): int
    {
        return $this->sellableLots()->sum(fn (InventoryLot $lot): int => $lot->quantity);
    }
}
