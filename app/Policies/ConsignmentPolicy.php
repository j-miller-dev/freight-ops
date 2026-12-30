<?php

namespace App\Policies;

use App\Models\Consignment;
use App\Models\User;

class ConsignmentPolicy
{
    /**
     * Any signed-in user, loaders included, per docs/domain-decisions.md.
     * The audit table records who did it.
     */
    public function holdBack(User $user, Consignment $consignment): bool
    {
        return $user->exists;
    }
}
