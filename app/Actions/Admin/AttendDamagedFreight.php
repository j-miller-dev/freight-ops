<?php

namespace App\Actions\Admin;

use App\Models\HandlingUnit;
use App\Models\User;

/** A scaler says they have the damaged pallet, so the floor knows it is being looked at. */
class AttendDamagedFreight
{
    public function handle(HandlingUnit $handlingUnit, User $attendant): HandlingUnit
    {
        $handlingUnit->forceFill(['damage_attended_by' => $attendant->getKey()])->save();

        return $handlingUnit;
    }
}
