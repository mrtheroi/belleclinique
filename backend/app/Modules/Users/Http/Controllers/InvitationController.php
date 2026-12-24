<?php

declare(strict_types=1);

namespace App\Modules\Users\Http\Controllers;

use App\Modules\Users\Http\Requests\AcceptInvitationRequest;
use App\Modules\Users\Services\InvitationService;
use Illuminate\Http\Response;

final class InvitationController
{
    public function __construct(private readonly InvitationService $invitations) {}

    public function accept(AcceptInvitationRequest $request): Response
    {
        $this->invitations->accept($request->email(), $request->token(), $request->password());

        return response()->noContent();
    }
}
