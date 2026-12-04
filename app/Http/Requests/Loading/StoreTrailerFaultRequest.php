<?php

namespace App\Http\Requests\Loading;

use App\Enums\TrailerFaultCategory;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreTrailerFaultRequest extends FormRequest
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
            'category' => ['required', Rule::enum(TrailerFaultCategory::class)],
            'note' => ['nullable', 'string', 'max:500'],
            'photo' => ['nullable', 'image', 'max:15360'],
        ];
    }

    public function category(): TrailerFaultCategory
    {
        return TrailerFaultCategory::from($this->validated('category'));
    }
}
