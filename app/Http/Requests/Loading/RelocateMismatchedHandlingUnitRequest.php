<?php

namespace App\Http\Requests\Loading;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class RelocateMismatchedHandlingUnitRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can(
            'load',
            $this->route('manifest'),
        ) ?? false;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'barcode' => [
                'required',
                'string',
                'max:255',
            ],
            'choice' => [
                'required',
                Rule::in(['dock', 'bay']),
            ],
            'client_event_id' => [
                'required',
                'uuid',
            ],
            'occurred_at' => [
                'required',
                'date',
            ],
        ];
    }
}
