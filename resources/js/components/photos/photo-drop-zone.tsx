import { FolderOpen, ImagePlus, Inbox } from 'lucide-react';
import { useRef, useState } from 'react';
import type { ChangeEvent, DragEvent } from 'react';
import { Button } from '@/components/ui/button';

type Props = {
    inboxCount: number;
    loadingInbox: boolean;
    locked: boolean;
    onFiles: (files: File[]) => void;
    onLoadInbox: () => void;
};

// Where photos come in: dropped, picked, a whole card or folder, or whatever
// the depot's photo helper has sent.
export default function PhotoDropZone({
    inboxCount,
    loadingInbox,
    locked,
    onFiles,
    onLoadInbox,
}: Props) {
    const [dragging, setDragging] = useState(false);
    const fileInput = useRef<HTMLInputElement>(null);
    const folderInput = useRef<HTMLInputElement>(null);

    function onPick(event: ChangeEvent<HTMLInputElement>) {
        onFiles(Array.from(event.target.files ?? []));
        event.target.value = '';
    }

    function drop(event: DragEvent<HTMLElement>) {
        event.preventDefault();
        setDragging(false);
        onFiles(Array.from(event.dataTransfer.files));
    }

    return (
        <div
            onDragOver={(event) => {
                event.preventDefault();
                setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={drop}
            className={
                'mb-6 flex flex-col items-center gap-3 rounded-3xl border-2 border-dashed p-8 text-center transition ' +
                (dragging ? 'border-primary bg-primary/5' : 'bg-card')
            }
        >
            <ImagePlus className="size-10 text-muted-foreground" />
            <p className="font-medium">Drop photos here</p>
            <p className="max-w-md text-sm text-muted-foreground">
                Or choose them: open the card's photo folder and select all
                (Ctrl+A). Nothing is uploaded until you press Save.
            </p>
            <input
                ref={fileInput}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={onPick}
            />
            <input
                ref={folderInput}
                type="file"
                multiple
                className="hidden"
                onChange={onPick}
                // Not in React's types: lets the whole card or folder be chosen at once.
                {...{ webkitdirectory: '', directory: '' }}
            />
            <div className="flex flex-wrap justify-center gap-2">
                <Button
                    type="button"
                    onClick={() => folderInput.current?.click()}
                    disabled={locked}
                >
                    <FolderOpen /> Choose the card or folder
                </Button>
                <Button
                    type="button"
                    variant="outline"
                    onClick={() => fileInput.current?.click()}
                    disabled={locked}
                >
                    <ImagePlus /> Choose photos
                </Button>
                {inboxCount > 0 && (
                    <Button
                        type="button"
                        variant="outline"
                        onClick={onLoadInbox}
                        disabled={locked || loadingInbox}
                    >
                        <Inbox />
                        {loadingInbox
                            ? 'Loading…'
                            : `Load ${inboxCount} from the depot folder`}
                    </Button>
                )}
            </div>
        </div>
    );
}
