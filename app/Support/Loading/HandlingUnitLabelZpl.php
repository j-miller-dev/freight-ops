<?php

namespace App\Support\Loading;

use App\Models\HandlingUnit;
use App\Models\User;
use Carbon\CarbonInterface;

/**
 * A replacement sticker for a pallet whose original label is damaged or
 * unreadable. Deliberately minimal: just enough to re-identify the piece in
 * the warehouse (connote, piece number, a DG warning, and a barcode that
 * matches the pallet's existing barcode exactly, so a rescan still resolves
 * to the same HandlingUnit). It is not a recreation of the carrier's
 * consignment note or dangerous-goods declaration - see
 * docs/domain-decisions.md.
 *
 * Label size is 4x6" at 203dpi (812x1218 dots), the common Zebra desktop
 * label size.
 */
class HandlingUnitLabelZpl
{
    public function build(HandlingUnit $handlingUnit, User $reprintedBy, CarbonInterface $reprintedAt): string
    {
        $consignment = $handlingUnit->consignment;
        $destinationCode = $consignment?->destinationDepot?->code;

        $y = 40;
        $lines = ['^XA', '^CI28', '^PW812', '^LL1218'];

        $lines[] = $this->text(40, $y, 50, 'REPRINTED LABEL');
        $y += 60;
        $lines[] = sprintf('^FO40,%d^GB732,4,4^FS', $y);
        $y += 30;

        if ($consignment?->sender_name !== null) {
            $lines[] = $this->text(40, $y, 40, $consignment->sender_name);
            $y += 55;
        }

        if ($consignment?->receiver_name !== null) {
            $lines[] = $this->text(40, $y, 40, $consignment->receiver_name);
            $y += 55;
        }

        if ($destinationCode !== null) {
            $lines[] = $this->text(40, $y, 90, $destinationCode);
            $y += 110;
        }

        $lines[] = $this->text(40, $y, 70, 'Connote: '.($consignment?->connote_number ?? 'unknown'));
        $y += 85;

        $lines[] = $this->text(40, $y, 70, sprintf(
            'Piece %d of %d',
            $handlingUnit->piece_number,
            $consignment?->item_count ?? $handlingUnit->piece_number,
        ));
        $y += 90;

        if ($handlingUnit->dg_class !== null) {
            $lines[] = sprintf('^FO40,%d^GB732,170,4^FS', $y);
            $lines[] = $this->text(60, $y + 20, 80, 'DANGEROUS GOODS - CLASS '.$handlingUnit->dg_class);

            $shippingLine = trim(implode(' ', array_filter([
                $handlingUnit->un_number !== null ? 'UN'.$handlingUnit->un_number : null,
                $handlingUnit->proper_shipping_name,
            ])));

            if ($shippingLine !== '') {
                $lines[] = $this->text(60, $y + 115, 45, $shippingLine);
            }

            $y += 190;
        }

        $lines[] = sprintf('^FO40,%d^BY3', $y);
        $lines[] = sprintf('^FO40,%d^BCN,150,Y,N,N', $y + 20);
        $lines[] = '^FD'.$this->escape($handlingUnit->barcode).'^FS';
        $y += 200;

        $lines[] = $this->text(40, $y, 30, sprintf(
            'Reprinted %s by %s',
            $reprintedAt->toDayDateTimeString(),
            $reprintedBy->name,
        ));

        $lines[] = '^XZ';

        return implode("\n", $lines);
    }

    private function text(int $x, int $y, int $size, string $value): string
    {
        return sprintf('^FO%d,%d^A0N,%d,%d^FD%s^FS', $x, $y, $size, $size, $this->escape($value));
    }

    /** Strips ZPL's own control characters out of field data so they can't break the label format. */
    private function escape(string $value): string
    {
        return str_replace(['^', '~'], '', $value);
    }
}
