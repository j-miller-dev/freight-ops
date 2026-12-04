<?php

namespace App\Http\Requests\Loading;

use App\Support\Loading\LoadingChecklistItems;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreLoadingChecklistRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can('load', $this->route('manifest')) ?? false;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'exceptions' => ['array'],
            'exceptions.*.key' => ['required', 'string', Rule::in(LoadingChecklistItems::validKeys())],
            'exceptions.*.note' => ['nullable', 'string', 'max:255'],
            'driver_present' => ['required', 'boolean'],
            'strapper_name' => ['nullable', 'string', 'max:255'],
            'loader_signature' => ['required', 'string', 'starts_with:data:image/', 'max:200000'],
        ];
    }

    /**
     * @return list<array{key: string, note: string|null}>
     */
    public function exceptions(): array
    {
        /** @var list<array{key: string, note: string|null}> $exceptions */
        $exceptions = $this->validated('exceptions', []);

        return array_map(fn (array $exception): array => [
            'key' => $exception['key'],
            'note' => $exception['note'] ?? null,
        ], $exceptions);
    }
}
