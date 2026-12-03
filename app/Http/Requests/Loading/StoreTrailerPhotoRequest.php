<?php

namespace App\Http\Requests\Loading;

use App\Enums\TrailerPhotoSection;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreTrailerPhotoRequest extends FormRequest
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
            'photo' => ['required', 'image', 'max:15360'],
            'section' => ['nullable', Rule::enum(TrailerPhotoSection::class)],
        ];
    }

    public function section(): ?TrailerPhotoSection
    {
        $section = $this->validated('section');

        return $section === null ? null : TrailerPhotoSection::from($section);
    }
}
