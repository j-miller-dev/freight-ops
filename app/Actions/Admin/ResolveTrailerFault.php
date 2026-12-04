<?php

namespace App\Actions\Admin;

use App\Models\TrailerFault;
use App\Models\User;
use Illuminate\Support\Carbon;

class ResolveTrailerFault
{
    public function handle(TrailerFault $fault, User $resolvedBy): TrailerFault
    {
        $fault->resolved_at = Carbon::now();
        $fault->resolved_by = $resolvedBy->getKey();
        $fault->save();

        return $fault;
    }
}
