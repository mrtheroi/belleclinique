<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * The client form now asks only for name, sex and phone; the rest is filled in at the visit.
 * Allergies become a yes/no answer plus what the client is allergic to.
 */
return new class extends Migration
{
    private const array NOW_OPTIONAL = ['birth_date', 'marital_status', 'occupation', 'language', 'religion', 'address', 'allergies', 'email'];

    /**
     * What clients registered before this change answered when they had no allergies.
     */
    private const string NO_ALLERGIES = '/^(ninguna|ninguno|no|negadas?|niega)\.?$/iu';

    public function up(): void
    {
        Schema::table('clients', function (Blueprint $table): void {
            $table->string('sex')->nullable()->after('name');
            $table->boolean('has_allergies')->nullable()->after('address');
            $table->date('birth_date')->nullable()->change();
            $table->string('marital_status')->nullable()->change();
            $table->string('occupation')->nullable()->change();
            $table->string('language')->nullable()->change();
            $table->string('religion')->nullable()->change();
            $table->string('address')->nullable()->change();
            $table->text('allergies')->nullable()->change();
            $table->string('email')->nullable()->change();
        });

        DB::table('clients')->orderBy('id')->each(function (object $client): void {
            $none = preg_match(self::NO_ALLERGIES, trim((string) $client->allergies)) === 1;
            DB::table('clients')->where('id', $client->id)->update([
                'has_allergies' => ! $none,
                'allergies' => $none ? null : $client->allergies,
            ]);
        });
    }

    /**
     * Rolling back needs every client to have all the personal data of the old form.
     */
    public function down(): void
    {
        DB::table('clients')->where('has_allergies', '!=', true)->orWhereNull('has_allergies')->update(['allergies' => 'Ninguna']);

        Schema::table('clients', function (Blueprint $table): void {
            $table->dropColumn(['sex', 'has_allergies']);
        });
        Schema::table('clients', function (Blueprint $table): void {
            $table->date('birth_date')->nullable(false)->change();
            foreach (array_diff(self::NOW_OPTIONAL, ['birth_date', 'allergies']) as $column) {
                $table->string($column)->nullable(false)->change();
            }
            $table->text('allergies')->nullable(false)->change();
        });
    }
};
