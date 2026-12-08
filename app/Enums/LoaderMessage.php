<?php

namespace App\Enums;

/** The few things a loader can tell the scaler with one press. */
enum LoaderMessage: string
{
    case IbcsLoaded = 'ibcs_loaded';
    case NeedScaler = 'need_scaler';
    case WontFit = 'wont_fit';
    case CheckPlacards = 'check_placards';
    case LabelReprint = 'label_reprint';

    public function label(): string
    {
        return match ($this) {
            self::IbcsLoaded => 'IBCs loaded, need EIP stickers',
            self::NeedScaler => 'Need a scaler at my trailer',
            self::WontFit => 'Freight won\'t all fit',
            self::CheckPlacards => 'DG loaded, check placards',
            self::LabelReprint => 'Pallet dropped off for label reprint',
        };
    }
}
